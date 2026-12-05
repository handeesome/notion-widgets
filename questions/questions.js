// 修改这里的默认问题并重新部署，可让所有访问者使用同一套题库。
// 页面内「编辑问题」只覆盖当前浏览器的题库。
window.QUESTION_CARDS = [
  "最近，有什么小事让你觉得这一天还不错？",
  "如果多出一个完全自由的下午，你想怎么度过？",
  "有没有一个你曾经很确定、后来改变了的想法？",
  "你会怎样向一个新朋友介绍你喜欢的地方？",
  "最近读到或看到的什么内容，让你想找人聊一聊？",
  "什么样的时刻，会让你觉得自己被理解了？",
  "有没有一件你一直想学，却还没开始的事？",
  "如果可以重访某一天，你想回去看看什么？",
  "你觉得，一段舒服的对话需要什么？",
  "有没有一个看似普通、却对你很重要的习惯？",
  "对于同一件事，我们可能会有哪些不同的理解？",
  "有什么问题，是你现在还没有答案、但愿意继续想的？",
];

window.QuestionChoices = {
  topic: "⚡ 快问快答",
  render(node, text, topic) {
    const options = topic === this.topic ? text.split(/\s+or\s+/i).map(value => value.trim()) : [];
    const isChoice = options.length === 2 && options.every(Boolean);
    node.classList.toggle("is-choice", isChoice);
    if (!isChoice) {
      node.textContent = text;
      return;
    }
    const left = document.createElement("span");
    const separator = document.createElement("span");
    const right = document.createElement("span");
    left.className = right.className = "choice-option";
    separator.className = "choice-separator";
    separator.lang = "en";
    left.textContent = options[0];
    separator.textContent = " or ";
    right.textContent = options[1];
    node.replaceChildren(left, separator, right);
  }
};
