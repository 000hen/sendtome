import { Check, MessageCircle, PartyPopper, Send, X } from "lucide-react";
import { type SubmitEvent, useState } from "react";

type SendState =
    | { type: "idle" }
    | { type: "sending" }
    | { type: "success" }
    | { type: "error"; status?: number };

const wait = (ms: number) => new Promise((res) => setTimeout(res, ms));

export default function App() {
    const [message, setMessage] = useState("");
    const [handle, setHandle] = useState("");
    const [state, setState] = useState<SendState>({ type: "idle" });
    const [showReceived, setShowReceived] = useState(false);

    const sendMessage = async () => {
        const content = message.trim();

        if (!content || state.type === "sending") {
            return;
        }

        setShowReceived(false);
        setState({ type: "sending" });

        try {
            const [response] = await Promise.all([
                fetch("/api/messages", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                        content,
                        handle,
                    }),
                }),
                wait(1200),
            ]);

            if (!response.ok) {
                setState({ type: "error", status: response.status });
                return;
            }

            setState({ type: "success" });
            setTimeout(() => {
                setShowReceived(true);
            }, 2400);
        } catch {
            setState({ type: "error" });
        }
    };

    const handleSubmit = (event: SubmitEvent) => {
        event.preventDefault();
        void sendMessage();
    };

    const reset = () => {
        setMessage("");
        setState({ type: "idle" });
        setShowReceived(false);
    };

    const date = new Intl.DateTimeFormat("en", {
        month: "long",
        day: "numeric",
        year: "numeric",
    }).format(new Date());

    const phoneVisible = state.type !== "idle" && !showReceived;
    const rateLimited = state.type === "error" && state.status === 429;

    return (
        <div className="flex min-h-screen items-center justify-center bg-neutral-50 p-6">
            <div className="grid w-full max-w-5xl items-center gap-12 md:grid-cols-2">
                {/* Composer */}
                <div
                    className={[
                        "transition-all duration-700",
                        showReceived
                            ? "translate-y-3 opacity-0"
                            : "translate-y-0 opacity-100",
                    ].join(" ")}
                >
                    <p className="mb-2 text-sm font-medium uppercase tracking-wider text-neutral-400">
                        Send me a message
                    </p>

                    <h2 className="mb-8 text-4xl font-semibold tracking-tight text-neutral-950">
                        Say something.
                    </h2>

                    <form onSubmit={handleSubmit}>
                        <div className="rounded-3xl border border-neutral-200 bg-white p-2 shadow-sm">
                            <label className="flex items-center border-b border-neutral-100 px-5 py-4 text-base">
                                <span className="text-neutral-400">@</span>
                                <input
                                    value={handle}
                                    onChange={(event) =>
                                        setHandle(
                                            event.target.value.replace(
                                                /[^A-Za-z0-9_.]/g,
                                                "",
                                            ),
                                        )
                                    }
                                    disabled={state.type === "sending"}
                                    maxLength={30}
                                    placeholder="handle"
                                    aria-label="Your handle"
                                    autoComplete="username"
                                    spellCheck={false}
                                    className="w-full bg-transparent pl-0.5 text-neutral-900 outline-none placeholder:text-neutral-300 disabled:opacity-60"
                                />
                            </label>

                            <textarea
                                value={message}
                                onChange={(event) =>
                                    setMessage(event.target.value)
                                }
                                disabled={state.type === "sending"}
                                rows={5}
                                maxLength={1000}
                                placeholder="Type your message..."
                                className="w-full resize-none bg-transparent p-5 text-lg text-neutral-900 outline-none placeholder:text-neutral-300 disabled:opacity-60"
                            />

                            <div className="flex items-center justify-between p-2">
                                {state.type === "error" && (
                                    <button
                                        type="button"
                                        onClick={() =>
                                            setState({ type: "idle" })
                                        }
                                        className="px-3 text-sm text-neutral-400 transition hover:text-neutral-800"
                                    >
                                        Try again
                                    </button>
                                )}

                                <button
                                    type="submit"
                                    disabled={
                                        !message.trim() ||
                                        state.type === "sending"
                                    }
                                    className="ml-auto flex items-center gap-2 rounded-full bg-neutral-950 px-6 py-3 text-sm font-medium text-white transition hover:bg-neutral-800 disabled:cursor-not-allowed disabled:opacity-40"
                                >
                                    {state.type === "sending"
                                        ? "Sending..."
                                        : "Send"}

                                    {state.type !== "sending" && <Send />}
                                </button>
                            </div>
                        </div>
                    </form>
                </div>

                {/* Animation */}
                <div className="relative flex min-h-[520px] items-center justify-center">
                    <div
                        className={[
                            "absolute transition-all duration-700 ease-out",
                            phoneVisible
                                ? "scale-100 opacity-100"
                                : "scale-95 opacity-0",
                        ].join(" ")}
                    >
                        <Phone shake={rateLimited}>
                            {state.type === "sending" && <SendingState />}

                            {state.type === "success" && (
                                <Notification
                                    title={handle ? `@${handle}` : "New message"}
                                    message={message}
                                />
                            )}

                            {rateLimited && <FamousState />}

                            {state.type === "error" && !rateLimited && (
                                <ErrorDialog />
                            )}
                        </Phone>
                    </div>

                    {/* Final received state */}
                    <div
                        className={[
                            "absolute text-center transition-all duration-1000 ease-out",
                            showReceived
                                ? "translate-y-0 scale-100 opacity-100"
                                : "pointer-events-none translate-y-6 scale-95 opacity-0",
                        ].join(" ")}
                    >
                        <div className="mx-auto mb-6 flex size-14 items-center justify-center rounded-full bg-neutral-950 text-white">
                            <Check />
                        </div>

                        <p className="mb-2 text-sm font-medium text-neutral-400">
                            {date}
                        </p>

                        <h2 className="text-4xl font-semibold tracking-tight text-neutral-950">
                            Got it!
                        </h2>

                        <p className="mx-auto mt-4 max-w-xs leading-relaxed text-neutral-500">
                            Your message made it to my phone.
                        </p>

                        <button
                            type="button"
                            onClick={reset}
                            className="mt-8 text-sm font-medium text-neutral-500 underline decoration-neutral-300 underline-offset-4 transition hover:text-neutral-950"
                        >
                            Send another
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}

function Phone({
    shake,
    children,
}: {
    shake: boolean;
    children?: React.ReactNode;
}) {
    return (
        <div
            className={[
                "relative h-[380px] w-[280px] overflow-hidden",
                shake
                    ? "motion-safe:animate-[phone-shake_120ms_ease-in-out_6]"
                    : "",
            ].join(" ")}
        >
            <div className="absolute inset-x-0 top-0 h-[520px] rounded-[48px] border-[6px] border-neutral-900 bg-neutral-50 shadow-2xl">
                {/* Notification area */}
                <div className="absolute inset-x-4 top-4 z-20 ">{children}</div>

                {/* App icons */}
                <div className="flex justify-center gap-5 pt-32">
                    <div className="size-12 rounded-xl border-2 border-neutral-300" />
                    <div className="size-12 rounded-xl border-2 border-neutral-300" />
                    <div className="size-12 rounded-xl border-2 border-neutral-300" />
                </div>
            </div>

            <div className="pointer-events-none absolute inset-x-0 bottom-0 z-30 h-32 bg-gradient-to-b from-transparent to-neutral-50" />
        </div>
    );
}

function SendingState() {
    return (
        <div className="animate-[notification-in_500ms_ease-out] rounded-4xl border border-neutral-200 bg-white p-4 shadow-lg">
            <div className="flex flex-col items-center">
                <div className="relative flex size-16 items-center justify-center">
                    <div className="absolute inset-0 rounded-full border-2 border-neutral-300" />

                    <div className="absolute inset-0 animate-spin rounded-full border-2 border-transparent border-t-neutral-950" />

                    <MessageCircle />
                </div>

                <p className="mt-5 text-sm font-medium text-neutral-700">
                    Sending it my way...
                </p>

                <p className="mt-1 text-xs text-neutral-400">Hold on a sec.</p>
            </div>
        </div>
    );
}

function Notification({
    title,
    message,
}: {
    title: string;
    message: string;
}) {
    return (
        <div className="animate-[notification-in_500ms_ease-out] rounded-4xl border border-neutral-200 bg-white p-4 shadow-lg">
            <div className="mb-3 flex items-center gap-2">
                <div className="flex size-8 items-center justify-center rounded-xl bg-neutral-950 text-xs font-bold text-white">
                    M
                </div>

                <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                        <p className="truncate text-xs font-semibold text-neutral-900">
                            {title}
                        </p>

                        <p className="text-[10px] text-neutral-400">now</p>
                    </div>
                </div>
            </div>
            <p className="line-clamp-3 text-sm leading-5 text-neutral-700">
                {message}
            </p>
        </div>
    );
}

const FANS = [
    { handle: "bestie", text: "omg hi!!" },
    { handle: "not_a_bot", text: "are you there?" },
    { handle: "fan_club", text: "first!!!" },
    { handle: "a_stranger", text: "hello from the internet" },
    { handle: "paparazzi", text: "one more photo pls" },
    { handle: "grandma", text: "how do I use this" },
    { handle: "mom", text: "so proud of you" },
];

const CONFETTI = Array.from({ length: 14 }, (_, i) => {
    const angle = (i / 14) * Math.PI * 2;
    const distance = 90 + (i % 3) * 22;
    return {
        x: Math.cos(angle) * distance,
        y: Math.sin(angle) * distance,
        color: ["bg-amber-400", "bg-rose-400", "bg-sky-400", "bg-emerald-400"][
            i % 4
        ],
    };
});

function FamousState() {
    return (
        <div className="relative">
            <div className="space-y-2">
                {FANS.map((fan, i) => (
                    <div
                        key={fan.handle}
                        style={{ animationDelay: `${i * 110}ms` }}
                        className="flex items-center gap-2 rounded-2xl border border-neutral-200 bg-white px-3 py-2 shadow-md motion-safe:animate-[flood-in_350ms_cubic-bezier(0.16,1,0.3,1)_both]"
                    >
                        <div className="flex size-6 shrink-0 items-center justify-center rounded-lg bg-neutral-950 text-[10px] font-bold text-white">
                            {fan.handle[0].toUpperCase()}
                        </div>
                        <p className="min-w-0 flex-1 truncate text-xs text-neutral-700">
                            <span className="font-semibold text-neutral-900">
                                @{fan.handle}
                            </span>{" "}
                            {fan.text}
                        </p>
                    </div>
                ))}
            </div>

            <div className="absolute inset-x-0 top-12 flex justify-center">
                {CONFETTI.map((piece, i) => (
                    <span
                        key={i}
                        style={
                            {
                                "--x": `${piece.x}px`,
                                "--y": `${piece.y}px`,
                            } as React.CSSProperties
                        }
                        className={`absolute top-1/2 size-2 rounded-sm opacity-0 ${piece.color} motion-safe:animate-[confetti_900ms_ease-out_1150ms_both]`}
                    />
                ))}

                <div
                    role="alert"
                    className="relative w-full rounded-[28px] bg-white/95 px-5 py-6 text-center shadow-2xl backdrop-blur-xl motion-safe:animate-[famous-in_600ms_cubic-bezier(0.34,1.56,0.64,1)_1000ms_both]"
                >
                    <div className="mx-auto mb-4 flex size-14 items-center justify-center rounded-full bg-amber-50">
                        <PartyPopper className="text-amber-500" />
                    </div>

                    <h3 className="text-xl font-semibold tracking-tight text-neutral-950">
                        Mom, I'm famous!
                    </h3>

                    <p className="mt-2 text-sm leading-5 text-neutral-500">
                        Too many people are messaging me right now. Try again
                        in a minute.
                    </p>
                </div>
            </div>
        </div>
    );
}

function ErrorDialog() {
    return (
        <div className="absolute inset-0 z-20 flex items-center justify-center px-5">
            <div className="w-full animate-[dialog-in_500ms_cubic-bezier(0.16,1,0.3,1)_both] rounded-[28px] bg-white/90 px-5 py-7 text-center shadow-2xl backdrop-blur-xl">
                <div className="mx-auto mb-5 flex size-16 items-center justify-center rounded-full bg-red-50">
                    <X className="text-red-400" />
                </div>

                <h3 className="text-lg font-semibold tracking-tight text-neutral-950">
                    Oops, that didn't make it.
                </h3>

                <p className="mt-2 text-sm leading-5 text-neutral-500">
                    Looks like I couldn't receive your message. Mind trying
                    again?
                </p>
            </div>
        </div>
    );
}
