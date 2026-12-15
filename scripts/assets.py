"""Rebuild runtime assets from the unmodified originals."""
from pathlib import Path
import json, subprocess, wave
import numpy as np
import trimesh
from PIL import Image

root = Path('assets')
for f in root.rglob('*.max'):
    print(f, f.stat().st_size)
for f in root.rglob('*.jpg'):
    with Image.open(f) as im:
        print(f.name, im.size, im.getextrema())

# Same geometry as FBX. OBJ preserves indexed faces for connected component extraction.
m = trimesh.load(next(root.rglob('*.obj')), force='mesh', skip_materials=True)
m.apply_translation(-m.bounds.mean(0))
m.apply_transform(trimesh.transformations.rotation_matrix(-1.09, [0,1,0]))
groups = {}
for part in m.split(only_watertight=False):
    n = len(part.faces)
    kind = {4512:'gourd',3168:'mouth',3200:'cord',20640:'pipe',9312:'side',3360:'foot'}.get(n,'trim')
    groups.setdefault(kind,[]).append(part)
assert len(groups['side'])==2 and 'gourd' in groups
scene = trimesh.Scene()
for name,parts in groups.items():
    p = trimesh.util.concatenate(parts)
    p.vertices = p.vertices.round(3)
    p.visual = trimesh.visual.ColorVisuals(mesh=p)
    scene.add_geometry(p,node_name=name,geom_name=name)
Path('web/public/models').mkdir(parents=True,exist_ok=True)
Path('.tmp').mkdir(exist_ok=True)
scene.export('.tmp/model.glb',include_normals=True)
subprocess.run(['node','scripts/compress.mjs'],check=True)

out = Path('web/public/audio/hulusi')
out.mkdir(parents=True,exist_ok=True)
bank = []
for file in sorted((root/'sound').glob('*.wav')):
    with wave.open(str(file)) as w:
        rate = w.getframerate()
        size = w.getsampwidth()
        data = w.readframes(w.getnframes())
        x = np.array([int.from_bytes(data[i:i+size],'little',signed=True)
                      for i in range(0,len(data),size)],dtype=float).reshape(-1,w.getnchannels()).mean(1)
    x -= x.mean()
    x /= max(abs(x))
    # Use multiple harmonics to avoid mistaking a loud overtone for the root.
    mid = x[len(x)//4:3*len(x)//4]
    spectrum = abs(np.fft.rfft(mid*np.hanning(len(mid)),rate*4))
    bins = np.arange(250*4,1000*4)
    score = sum(spectrum[bins*k] / k**.5 for k in range(1,6))
    hz = float(bins[score.argmax()]/4)
    if hz > 600 and spectrum[round(hz*2)] > .18*spectrum[round(hz*4)]:
        hz /= 2
    midi = round(69+12*np.log2(hz/440))
    print(file.name,hz,midi)
    # Correlate a short overlap before the loop, bake a smooth wrap into its end.
    a,b,L = int(.32*len(x)),int(.82*len(x)),int(rate*.045)
    period = round(rate/hz)
    b = min(range(b-period,b+period),key=lambda i:np.mean((x[i-L:i]-x[a-L:a])**2))
    mix = .5-.5*np.cos(np.linspace(0,np.pi,L))
    x[b-L:b] = x[b-L:b]*(1-mix)+x[a-L:a]*mix
    x[:200] *= np.linspace(0,1,200)
    name = f'midi-{midi}.wav'
    if any(s['file']==name for s in bank):
        raise ValueError('duplicate root '+name)
    with wave.open(str(out/name),'wb') as w:
        w.setparams((1,2,rate,0,'NONE',''))
        w.writeframes((x[:b]*26000).astype('<i2').tobytes())
    bank.append(dict(file=name,source=file.name,hz=hz,start=a/rate,end=b/rate,
                     gain=round(min(1,.17/np.std(x[a:b])),3)))
(out/'manifest.json').write_text(json.dumps(bank,indent=2))
