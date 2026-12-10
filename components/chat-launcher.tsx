import { site } from "@/content/site";

const NOTICE =
  "This is a demo built by rulo.digital. Your real assistant would be trained on your business and connected to your phone, texts and calendar.";

const LOADER =
  'window.addEventListener("load",function(){var s=document.createElement("script");s.src="/chat/widget.js";document.body.appendChild(s);});';

export function ChatLauncher() {
  return (
    <div className="demo-chat">
      <p className="demo-chat-note" id="demo-chat-note" data-chat-note>
        {NOTICE}
      </p>
      <button
        type="button"
        className="button button-call demo-chat-open"
        aria-describedby="demo-chat-note"
        aria-expanded="false"
        aria-haspopup="dialog"
        data-chat-open
        data-chat-phone={site.phone.display}
        data-chat-tel={site.phone.tel}
      >
        Ask about a visit
      </button>
      <script dangerouslySetInnerHTML={{ __html: LOADER }} />
    </div>
  );
}
