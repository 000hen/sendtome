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
const FLIGHT_DURATION = 1100;
const CROSSFADE_DURATION = 300;

const EXITS = {
    error: {
        offsetY: 90,
        wobble: "rotate(6deg)",
        duration: 450,
        easing: "cubic-bezier(0.4, 0, 0.6, 1)",
    },
    "rate-limited": {
        offsetY: undefined,
        wobble: "scale(1.06) rotate(-4deg)",
        duration: 400,
        easing: "cubic-bezier(0.2, 0.9, 0.4, 1)",
    },
};

const CONTENT_FADE_IN = [
    { opacity: 0, offset: 0 },
    { opacity: 0, offset: 0.15 },
    { opacity: 1, offset: 0.35 },
];

const flightPoints = () => {
    const card = form.getBoundingClientRect();
    const slot = notification.getBoundingClientRect();
    const phoneTop = notification
        .closest(".phone")!
        .getBoundingClientRect().top;

    return {
        card: { ...rect(card), borderRadius: "1.5rem" },
        folded: {
            ...rect(
                slot,
                card.left + (card.width - slot.width) / 2,
                card.top + (card.height - slot.height) / 2,
            ),
            borderRadius: "2rem",
        },
        above: {
            ...rect(slot, slot.left, phoneTop - slot.height - 24),
            borderRadius: "2rem",
        },
        slot: { ...rect(slot), borderRadius: "2rem" },
        slotBox: slot,
    };
};

const startFlight = () => {
    const content = notificationContent.cloneNode(true) as HTMLElement;
    content.style.width = `${notificationContent.offsetWidth}px`;
    flyer.replaceChildren(content);
    app.toggleAttribute("data-flying", true);
    return content;
};

const endFlight = () => {
    app.toggleAttribute("data-flying", false);
    for (const animation of [
        ...flyer.getAnimations({ subtree: true }),
        ...form.getAnimations(),
    ]) {
        animation.cancel();
    }
    flyer.removeAttribute("style");
    flyer.replaceChildren();
};

const flyIntoPhone = async () => {
    if (reducedMotion.matches) {
        return;
    }

    const { card, folded, above, slot } = flightPoints();
    const content = startFlight();
    const timing = { duration: FLIGHT_DURATION, fill: "forwards" } as const;

    const flight = flyer.animate(
        [
            { ...card, offset: 0 },
            { ...folded, offset: 0.35 },
            { ...above, offset: 0.75 },
            { ...slot, offset: 1 },
        ],
        { ...timing, easing: FLIGHT_EASE },
    );
    content.animate(CONTENT_FADE_IN, timing);

    await flight.finished;
    endFlight();
};

const flyBack = async (failure: "error" | "rate-limited") => {
    notificationTitle.textContent = "Not delivered";

    if (reducedMotion.matches) {
        setState(failure);
        return;
    }

    const { card, folded, above, slot, slotBox } = flightPoints();
    const content = startFlight();
    Object.assign(flyer.style, slot);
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

    const exit = EXITS[failure];
    const exitPoint =
        exit.offsetY === undefined
            ? above
            : {
                  ...slot,
                  ...rect(slotBox, slotBox.left, slotBox.top + exit.offsetY),
              };

    await flyer.animate(
        [
            { ...slot, transform: "none" },
            { ...exitPoint, transform: exit.wobble },
        ],
        { duration: exit.duration, easing: exit.easing, fill: "forwards" },
    ).finished;

    const path = [
        { ...card, offset: 0 },
        { ...folded, offset: 0.4 },
        { ...exitPoint, offset: 1 },
    ];
    const reverse = {
        duration: FLIGHT_DURATION,
        direction: "reverse",
        fill: "forwards",
    } as const;
    const crossfade = {
        duration: CROSSFADE_DURATION,
        delay: FLIGHT_DURATION - CROSSFADE_DURATION,
        fill: "forwards",
    } as const;

    const flight = flyer.animate(path, { ...reverse, easing: FLIGHT_EASE });
    flyer.animate([{ transform: exit.wobble }, { transform: "none" }], {
        duration: FLIGHT_DURATION * 0.4,
        easing: FLIGHT_EASE,
        fill: "forwards",
    });
    content.animate(CONTENT_FADE_IN, reverse);
    flyer.animate([{ opacity: 1 }, { opacity: 0 }], crossfade);
    form.animate([{ opacity: 0 }, { opacity: 1 }], crossfade);

    await flight.finished;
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
