(function () {
  var opener = document.querySelector("[data-chat-open]");
  var source = document.querySelector("[data-chat-note]");
  if (!opener || !source || opener.getAttribute("data-ready") === "true") return;
  opener.setAttribute("data-ready", "true");

  var phone = opener.getAttribute("data-chat-phone") || "";
  var tel = opener.getAttribute("data-chat-tel") || "";
  var notice = source.textContent.trim();
  var messages = [];
  var launcher = opener.closest(".demo-chat");
  var panel = document.createElement("div");
  panel.className = "demo-chat-panel";
  panel.setAttribute("role", "dialog");
  panel.setAttribute("aria-modal", "true");
  panel.setAttribute("aria-labelledby", "demo-chat-title");
  panel.hidden = true;

  var title = document.createElement("h2");
  title.id = "demo-chat-title";
  title.textContent = "Ask about a visit";
  var note = document.createElement("p");
  note.textContent = notice;
  var log = document.createElement("div");
  log.className = "demo-chat-log";
  log.setAttribute("role", "log");
  log.setAttribute("aria-live", "polite");
  var form = document.createElement("form");
  form.className = "demo-chat-form";
  var label = document.createElement("label");
  label.setAttribute("for", "demo-chat-message");
  label.textContent = "Message";
  var field = document.createElement("textarea");
  field.id = "demo-chat-message";
  field.required = true;
  field.rows = 3;
  field.maxLength = 500;
  var send = document.createElement("button");
  send.type = "submit";
  send.className = "button button-call";
  send.textContent = "Send";
  var close = document.createElement("button");
  close.type = "button";
  close.className = "demo-chat-close";
  close.textContent = "Close";
  label.append(field);
  form.append(label, send);
  panel.append(title, note, log, form, close);
  document.body.append(panel);

  function fallback() {
    return "Call " + phone + ".";
  }

  function addLine(text) {
    var line = document.createElement("p");
    line.textContent = text;
    log.append(line);
    panel.scrollTop = panel.scrollHeight;
  }

  function focusables() {
    return [field, send, close].filter(function (item) { return !item.disabled; });
  }

  function openPanel() {
    panel.hidden = false;
    opener.setAttribute("aria-expanded", "true");
    if (launcher) launcher.hidden = true;
    field.focus();
  }

  function userCount() {
    return messages.filter(function (message) { return message.role === "user"; }).length;
  }

  function lockChat() {
    field.disabled = true;
    field.required = false;
    send.disabled = true;
    if (panel.querySelector("[data-chat-call]")) return;
    var call = document.createElement("a");
    call.href = tel.slice(0, 4) === "tel:" ? tel : "tel:" + tel;
    call.className = "button button-call";
    call.setAttribute("data-chat-call", "");
    call.textContent = "Call " + phone;
    form.append(call);
  }

  function closePanel() {
    panel.hidden = true;
    opener.setAttribute("aria-expanded", "false");
    if (launcher) launcher.hidden = false;
    messages = [];
    log.replaceChildren();
    field.disabled = false;
    field.required = true;
    send.disabled = false;
    var call = panel.querySelector("[data-chat-call]");
    if (call) call.remove();
    opener.focus();
  }

  opener.addEventListener("click", openPanel);
  close.addEventListener("click", closePanel);
  panel.addEventListener("keydown", function (event) {
    if (event.key === "Escape") {
      event.preventDefault();
      closePanel();
      return;
    }
    if (event.key !== "Tab") return;
    var items = focusables();
    var first = items[0];
    var last = items[items.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  });

  form.addEventListener("submit", function (event) {
    event.preventDefault();
    var text = field.value.trim();
    if (!text || send.disabled) return;
    field.value = "";
    messages.push({ role: "user", content: text });
    addLine(text);
    send.disabled = true;
    fetch("/api/chat", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ messages: messages }),
    }).then(function (response) {
      return response.json();
    }).then(function (data) {
      var reply = data && typeof data.reply === "string" && data.reply.trim() ? data.reply.trim() : fallback();
      messages.push({ role: "assistant", content: reply });
      addLine(reply);
    }).catch(function () {
      var reply = fallback();
      messages.push({ role: "assistant", content: reply });
      addLine(reply);
    }).then(function () {
      if (userCount() > 20) {
        lockChat();
        return;
      }
      send.disabled = false;
      field.focus();
    });
  });
}());
