import { Message } from "@vencord/discord-types";
import { Parser, useEffect, useState } from "@webpack/common";

import { settings } from "./settings";
import { TranslateIcon } from "./TranslateIcon";
import { cl, translate, TranslationValue } from "./utils";

interface TranslationSetter {
    messageId: string;
    handleTranslation(v: TranslationValue): void;
}

const TranslationSetters = new Set<TranslationSetter>();

const translationCache = new Map<string, TranslationValue>();

export function handleTranslate(
    messageId: string,
    data: TranslationValue
) {
    for (const setter of TranslationSetters) {
        if (setter.messageId === messageId) {
            setter.handleTranslation(data);
        }
    }
}

function Dismiss({ onDismiss }: { onDismiss: () => void; }) {
    return (
        <button
            onClick={onDismiss}
            className={cl("dismiss")}
        >
            Dismiss
        </button>
    );
}

export function TranslationAccessory({
    message
}: {
    message: Message;
}) {
    const [translation, setTranslation] =
        useState<TranslationValue>();

    const {
        autoTranslate,
        receivedInput,
        receivedOutput,
        service
    } = settings.use([
        "autoTranslate",
        "receivedInput",
        "receivedOutput",
        "service"
    ]);

    useEffect(() => {
        if ((message as any).vencordEmbeddedBy) return;

        const setter: TranslationSetter = {
            messageId: message.id,
            handleTranslation: setTranslation
        };

        TranslationSetters.add(setter);

        return () => {
            TranslationSetters.delete(setter);
        };
    }, [message.id]);

    useEffect(() => {
        if (!autoTranslate) {
            setTranslation(undefined);
            return;
        }

        if ((message as any).vencordEmbeddedBy) return;

        const content =
            message.content ||
            message.messageSnapshots?.[0]?.message.content ||
            "";

        if (!content.trim()) return;

        let cancelled = false;

        const cacheKey = JSON.stringify([
            message.id,
            content,
            receivedInput,
            receivedOutput,
            service
        ]);

        const cached = translationCache.get(cacheKey);

        if (cached) {
            setTranslation(cached);
            return;
        }

        setTranslation(undefined);

        async function autoTranslateMessage() {
            try {
                const result = await translate(
                    "received",
                    content
                );

                if (cancelled) return;

                if (translationCache.size >= 1000) {
                    translationCache.clear();
                }

                translationCache.set(cacheKey, result);
                setTranslation(result);
            } catch (error) {
                console.error(
                    "[Translate] Auto-translation failed:",
                    error
                );
            }
        }

        void autoTranslateMessage();

        return () => {
            cancelled = true;
        };
    }, [
        message.id,
        message.content,
        autoTranslate,
        receivedInput,
        receivedOutput,
        service
    ]);

    if (!translation) return null;

    return (
        <span className={cl("accessory")}>
            <TranslateIcon
                width={16}
                height={16}
                className={cl("accessory-icon")}
            />

            {Parser.parse(translation.text)}

            <br />

            (translated from {translation.sourceLanguage}
            {" - "}
            <Dismiss
                onDismiss={() => setTranslation(undefined)}
            />)
        </span>
    );
}
