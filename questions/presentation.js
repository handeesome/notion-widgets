(() => {
  "use strict";
  const defaults = Object.freeze({
    name: "留一个问题", frontTop: "一段对话的开始", invitation: "留一点好奇，打开聊聊。",
    frontBottom: "给彼此一点思考的时间", backTop: "留给此刻的问题", backBottom: "听听彼此的答案",
    mode: "card", theme: "auto",
  });
  function normalize(value = {}) {
    const result = Object.fromEntries(Object.entries(defaults).map(([key, fallback]) => {
      const text = value && typeof value[key] === "string" ? value[key] : fallback;
      return [key, key === "mode" ? (["box", "card"].includes(text) ? text : fallback)
        : key === "theme" ? (["auto", "light", "dark"].includes(text) ? text : fallback) : text.slice(0, 100)];
    }));
    result.topicOrder = Array.isArray(value?.topicOrder)
      ? [...new Set(value.topicOrder.filter(topic => typeof topic === "string" && [...topic].length <= 30))].slice(0, 501)
      : [];
    return result;
  }
  function topicEntries(topics) {
    const counts = new Map([["", topics.length]]);
    for (const topic of topics) {
      const label = topic || "未分类";
      counts.set(label, (counts.get(label) || 0) + 1);
    }
    return [...counts];
  }
  function orderTopics(entries, order) {
    const counts = new Map(entries);
    const emoji = [...counts.keys()].filter(topic => /[\p{Extended_Pictographic}\p{Regional_Indicator}\u20e3]/u.test(topic));
    return [...new Set([...order, window.QuestionChoices.topic, ...emoji, ...counts.keys()])]
      .filter(topic => counts.has(topic)).map(topic => [topic, counts.get(topic)]);
  }
  window.QuestionPresentation = { defaults, normalize, topicEntries, orderTopics };
})();
