type SendState =
    | "idle"
    | "sending"
    | "success"
    | "error"
    | "rate-limited";

type SendResult = "success" | "error" | "rate-limited";

const byId = <T extends HTMLElement>(id: string) =>
    document.getElementById(id) as T;

const app = byId("app");
const form = byId<HTMLFormElement>("composer-form");
const handleInput = byId<HTMLInputElement>("handle");
const messageInput = byId<HTMLTextAreaElement>("message");
const submitButton = byId<HTMLButtonElement>("submit");
const notification = byId("notification");
const notificationContent = byId("notification-content");
const notificationTitle = byId("notification-title");
const notificationMessage = byId("notification-message");
const flyer = byId("flyer");
const receivedDate = byId("received-date");

const reducedMotion = matchMedia(
    "(prefers-reduced-motion: reduce)",
);

const dateFormat = new Intl.DateTimeFormat("en", {
    month: "long",
    day: "numeric",
    year: "numeric",
});

const wait = (ms: number) =>
    new Promise((res) => setTimeout(res, ms));

let state: SendState = "idle";
let receivedTimer: ReturnType<typeof setTimeout> | undefined;

const updateSubmit = () => {
    submitButton.disabled =
        !messageInput.value.trim() || state === "sending";
};

const setState = (next: SendState) => {
    state = next;
    app.dataset.state = next;
    handleInput.disabled = next === "sending";
    messageInput.disabled = next === "sending";
    updateSubmit();
};

const setReceived = (received: boolean) => {
    clearTimeout(receivedTimer);
    if (received) {
        receivedDate.textContent = dateFormat.format(new Date());
    }
    app.toggleAttribute("data-received", received);
};

const rect = (box: DOMRect, x = box.left, y = box.top) => ({
    left: `${x}px`,
    top: `${y}px`,
    width: `${box.width}px`,
    height: `${box.height}px`,
});

const FLIGHT_EASE = "cubic-bezier(0.65, 0, 0.35, 1)";

const EXIT_TRANSFORMS = {
    error: "translateY(170px) rotate(8deg)",
    "rate-limited": "translateY(-150px) scale(1.06) rotate(-4deg)",
};

const startFlight = () => {
    flyer.replaceChildren(notificationContent.cloneNode(true));
    app.toggleAttribute("data-flying", true);
    return flyer.firstElementChild as HTMLElement;
};

const endFlight = () => {
    app.toggleAttribute("data-flying", false);
    for (const animation of flyer.getAnimations({ subtree: true })) {
        animation.cancel();
    }
    flyer.removeAttribute("style");
    flyer.replaceChildren();
};

const flyIntoPhone = async () => {
    if (reducedMotion.matches) {
        return;
    }

    const from = form.getBoundingClientRect();
    const to = notification.getBoundingClientRect();
    const phoneTop = notification
        .closest(".phone")!
        .getBoundingClientRect().top;

    const content = startFlight();

    const flight = flyer.animate(
        [
            { ...rect(from), borderRadius: "1.5rem", offset: 0 },
            {
                ...rect(
                    to,
                    from.left + (from.width - to.width) / 2,
                    from.top + (from.height - to.height) / 2,
                ),
                borderRadius: "2rem",
                offset: 0.35,
            },
            {
                ...rect(to, to.left, phoneTop - to.height - 24),
                borderRadius: "2rem",
                offset: 0.75,
            },
            { ...rect(to), borderRadius: "2rem", offset: 1 },
        ],
        { duration: 1100, easing: FLIGHT_EASE, fill: "forwards" },
    );

    content.animate(
        [
            { opacity: 0, offset: 0 },
            { opacity: 0, offset: 0.15 },
            { opacity: 1, offset: 0.35 },
        ],
        { duration: 1100, fill: "forwards" },
    );

    await flight.finished;
    endFlight();
};

const flyBack = async (failure: "error" | "rate-limited") => {
    notificationTitle.textContent = "Not delivered";

    if (reducedMotion.matches) {
        setState(failure);
        return;
    }

    const from = notification.getBoundingClientRect();
    const content = startFlight();
    Object.assign(flyer.style, rect(from));
    setState(failure);

    await flyer.animate(
        [
            { transform: "translateX(0) rotate(0)" },
            { transform: "translateX(-4px) rotate(-1.5deg)" },
            { transform: "translateX(4px) rotate(1.5deg)" },
            { transform: "translateX(0) rotate(0)" },
        ],
        { duration: 120, iterations: 6, easing: "ease-in-out" },
    ).finished;

    const exit = EXIT_TRANSFORMS[failure];

    await flyer.animate(
        failure === "error"
            ? [{ transform: "none" }, { transform: exit }]
            : [
                  { transform: "none" },
                  {
                      transform: "translateY(-120px) scale(1.1) rotate(-5deg)",
                      offset: 0.6,
                  },
                  { transform: exit },
              ],
        {
            duration: failure === "error" ? 450 : 380,
            easing:
                failure === "error"
                    ? "cubic-bezier(0.55, 0, 1, 0.45)"
                    : "cubic-bezier(0.16, 1, 0.3, 1)",
            fill: "forwards",
        },
    ).finished;

    const to = form.getBoundingClientRect();
    const duration = 850;

    content.animate(
        [
            { opacity: 1, offset: 0 },
            { opacity: 1, offset: 0.55 },
            { opacity: 0, offset: 0.85 },
        ],
        { duration, fill: "forwards" },
    );

    await flyer.animate(
        [
            { ...rect(from), transform: exit, borderRadius: "2rem" },
            { ...rect(to), transform: "none", borderRadius: "1.5rem" },
        ],
        { duration, easing: FLIGHT_EASE, fill: "forwards" },
    ).finished;

    endFlight();
};

const sendMessage = async () => {
    const content = messageInput.value.trim();
    const handle = handleInput.value;

    if (!content || state === "sending") {
        return;
    }

    setReceived(false);
    notificationTitle.textContent = "Sending...";
    notificationMessage.textContent = content;
    setState("sending");

    const request = fetch("/api/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content, handle }),
    }).then(
        (response): SendResult => {
            if (response.ok) return "success";
            if (response.status === 429) return "rate-limited";
            return "error";
        },
        (): SendResult => "error",
    );

    const [result] = await Promise.all([
        request,
        wait(1200),
        flyIntoPhone(),
    ]);

    if (result !== "success") {
        await flyBack(result);
        return;
    }

    notificationTitle.textContent = handle ? `@${handle}` : "New message";
    receivedTimer = setTimeout(() => setReceived(true), 2400);
    setState(result);
};

handleInput.addEventListener("input", () => {
    handleInput.value = handleInput.value.replace(
        /[^A-Za-z0-9_.]/g,
        "",
    );
});

messageInput.addEventListener("input", updateSubmit);

form.addEventListener("submit", (event) => {
    event.preventDefault();
    void sendMessage();
});

byId("retry").addEventListener("click", () => setState("idle"));

byId("reset").addEventListener("click", () => {
    messageInput.value = "";
    setReceived(false);
    setState("idle");
});
