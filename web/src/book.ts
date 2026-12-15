import { fingering } from "./music";
const pages = [
  [
    "葫芦丝小史",
    "竹管里的乡音",
    "在云南德宏梁河，傣语里的“毕朗道”意为葫芦箫。傣族、德昂族和阿昌族都有人吹奏。过去，年轻人还会用它向心上人传情。",
    "三根竹管，分工各不同。主管奏出旋律，副管可以衬出绵长的和音。转动首页的乐器，找找主管背面的第七个音孔。",
  ],
  [
    "葫芦丝小史",
    "从舅舅的课堂开始",
    "梁河的傣族艺人哏德全，小时候跟舅舅冯绍兴学吹葫芦丝。后来，他自己做乐器、改进工艺，还把指法和演奏经验写入教材。",
    "哏德全把家乡的河流写进曲名《勐养江畔》。再听这首曲子时，不妨留意旋律是怎样从一个长音流向下一个音的。",
  ],
  [
    "葫芦丝小史",
    "从梁河走向舞台",
    "云南梁河的制作者在传统工艺上改进了音准和调式。不同调的乐器可以搭配演奏，独奏也有了更多选择。",
    "2014 年，梁河县因葫芦丝入选当届“中国民间文化艺术之乡”。今天，当地传承人也通过网络课堂和故事会分享手艺。",
  ],
  [
    "葫芦丝小史",
    "一枚簧片的声音",
    "制作者挑选成熟的葫芦，清理内瓤、晾干，再配上竹管。铜簧片装在管端，藏进葫芦斗。",
    "送入空气，簧片振动。按孔改变管中振动空气柱的有效长度。回到首页点“簧片”，可以透视它的位置。",
  ],
  [
    "葫芦丝小史",
    "听一听凤尾竹",
    "《月光下的凤尾竹》由施光南作曲。开头几个音短促地连在一起，随后落到绵长的低音上。",
    "进入亮灯跟吹，试试让低音 6 持续两个小节，看到休止提示再松开。",
  ],
  [
    "演奏入门",
    "先让双手放松",
    "实物演奏时，左手在上，左拇指按背孔。左手食指、中指和无名指盖住上三孔，右手对应三指盖住下三孔。用指腹轻盖，别用指尖戳。",
    "手机上建议先平放练习。左侧“背”映射背孔，前六孔分成上下两组。右上设置里可以调大小和间距。",
  ],
  [
    "演奏入门",
    "吹出第一个音",
    "轻含吹嘴，嘴角收住，平稳送气。吹长音时放松肩膀，尽量让声音均匀。",
    "手机默认自动吹气。先按背孔发出 5，加按前 1 孔变成 3，再加前 2 孔变成 2。试试按住背孔，另外两指依次落下。",
  ],
  [
    "演奏入门",
    "降 B 调指法",
    "从左至右是背孔和前 1 至 6 孔。实心为按住，空心为松开。全开孔时请按“按住吹气”或用麦克风。",
    "",
  ],
  [
    "演奏入门",
    "跟着灯光吹一遍",
    "金色呼吸灯提示该按的孔，按对变绿，多按会变红。遇到重复音就松开再按，遇到长音则继续保持。",
    "如果按住一个孔后另一个没反应，在孔位校准里开启触控测试。若触点数不再增加，可检查手机多指手势设置，或改用自动吹气减少触点。",
  ],
];
export function setupBook() {
  const book = document.querySelector<HTMLDialogElement>("#book")!;
  const el = (id: string) => document.getElementById(id)!;
  let current = 0;
  const lessons = pages.findIndex(([title]) => title === "演奏入门");
  const render = (index: number) => {
    current = index;
    const [chapter, title, body, tip] = pages[index];
    el("chapter").textContent = chapter;
    const chart = Object.entries(fingering)
      .sort((a, b) => a[1][1] - b[1][1])
      .map(
        ([bits, [name]]) =>
          "<div><b>" +
          name +
          "</b><span>" +
          bits.replaceAll("1", "●").replaceAll("0", "○") +
          "</span></div>",
      )
      .join("");
    el("page").innerHTML =
      "<h2>" +
      title +
      "</h2><p>" +
      body +
      "</p>" +
      (tip
        ? "<aside>" + tip + "</aside>"
        : '<section class="chart">' + chart + "</section>");
    const offset = index < lessons ? 0 : lessons;
    const count = index < lessons ? lessons : pages.length - lessons;
    el("number").textContent = index - offset + 1 + " / " + count;
    el("prev").textContent = index === offset ? "返回" : "上一页";
    el("next").textContent =
      index === pages.length - 1
        ? "开始吹奏"
        : index === lessons - 1
          ? "演奏入门"
          : "下一页";
    book.scrollTop = 0;
  };
  function open(index: number) {
    render(index);
    book.showModal();
  }
  el("culture").onclick = () => open(0);
  el("learn").onclick = () => open(lessons);
  el("prev").onclick = () =>
    current && current !== lessons ? render(current - 1) : book.close();
  el("next").onclick = () => {
    if (current === pages.length - 1) {
      book.close();
      el("enter").click();
    } else render(current + 1);
  };
  el("closeBook").onclick = () => book.close();
  return book;
}
