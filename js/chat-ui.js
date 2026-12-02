window.AgriChatUI = {
  render: function (container, getMessages, sendMessage, viewerRole) {
    container.replaceChildren();
    const messages = getMessages();
    const log = document.createElement("div");
    log.className = "chat-messages";
    log.setAttribute("role", "log");
    log.setAttribute("aria-live", "polite");
    log.setAttribute("aria-relevant", "additions text");

    messages.forEach(function (message) {
      const row = document.createElement("article");
      const isSystem = message.senderRole === "system";
      const isMine = message.senderRole === viewerRole;
      row.className = "chat-message" + (isSystem ? " system" : isMine ? " mine" : " incoming");

      const heading = document.createElement("strong");
      heading.textContent = isSystem ? message.senderName || "Order update" :
        message.senderName || (isMine ? "You" : "Shop");
      const body = document.createElement("p");
      body.textContent = message.text || "";
      const time = document.createElement("time");
      if (message.createdAt) {
        const timestamp = new Date(message.createdAt);
        if (Number.isFinite(timestamp.getTime())) {
          time.dateTime = timestamp.toISOString();
          time.textContent = timestamp.toLocaleString("en-PH", {
            dateStyle: "medium",
            timeStyle: "short"
          });
        }
      }

      row.appendChild(heading);
      row.appendChild(body);
      if (time.textContent) row.appendChild(time);
      log.appendChild(row);
    });

    if (messages.length === 0) {
      const empty = document.createElement("p");
      empty.className = "chat-empty";
      empty.textContent = "No messages yet. Send a message to start the conversation.";
      log.appendChild(empty);
    }
    container.appendChild(log);

    const form = document.createElement("form");
    form.className = "chat-reply-form";
    const input = document.createElement("textarea");
    input.rows = 2;
    input.maxLength = 1000;
    input.required = true;
    input.setAttribute("aria-label", "Write a message");
    input.placeholder = "Write a message (up to 1,000 characters)";
    const send = document.createElement("button");
    send.type = "submit";
    send.textContent = "Send";
    form.appendChild(input);
    form.appendChild(send);
    form.addEventListener("submit", function (event) {
      event.preventDefault();
      const text = input.value.trim();
      if (!text) {
        input.focus();
        return;
      }
      if (!sendMessage(text)) {
        if (window.AgriToast) {
          AgriToast.error("Message not sent", "This conversation is no longer available. Refresh and try again.");
        }
        return;
      }
      window.AgriChatUI.render(container, getMessages, sendMessage, viewerRole);
      container.dispatchEvent(new CustomEvent("agrichat:sent", { bubbles: true }));
    });
    container.appendChild(form);
    log.scrollTop = log.scrollHeight;
  }
};
