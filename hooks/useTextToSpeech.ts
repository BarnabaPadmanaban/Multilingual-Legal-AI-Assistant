import { useState, useCallback, useEffect } from 'react';

// Helper to ensure we get voices, as they can load asynchronously.
const getVoices = (): Promise<SpeechSynthesisVoice[]> => {
    return new Promise((resolve) => {
        let voices = window.speechSynthesis.getVoices();
        if (voices.length) {
            resolve(voices);
            return;
        }
        window.speechSynthesis.onvoiceschanged = () => {
            voices = window.speechSynthesis.getVoices();
            resolve(voices);
        };
    });
};

export const useTextToSpeech = () => {
    const [isPlaying, setIsPlaying] = useState(false);
    const [activeId, setActiveId] = useState<string | null>(null);

    const stop = useCallback(() => {
        window.speechSynthesis.cancel();
        setIsPlaying(false);
        setActiveId(null);
    }, []);
    
    useEffect(() => {
        // Stop speech when component unmounts
        return () => {
            stop();
        };
    }, [stop]);

    const play = useCallback(async (id: string, text: string, lang: string) => {
        if (isPlaying && activeId === id) {
            stop();
            return;
        }

        // Stop any currently playing audio before starting a new one
        if (window.speechSynthesis.speaking) {
            window.speechSynthesis.cancel();
        }
        
        const utterance = new SpeechSynthesisUtterance(text);
        utterance.lang = lang;
        
        try {
            const voices = await getVoices();
            const langPrefix = lang.split('-')[0];

            // 1. Prioritize the default voice for the given language.
            let selectedVoice = voices.find(voice => voice.lang.startsWith(langPrefix) && voice.default);
            
            // 2. If no default voice, find the first available voice for that language.
            if (!selectedVoice) {
                selectedVoice = voices.find(voice => voice.lang.startsWith(langPrefix));
            }

            if (selectedVoice) {
                utterance.voice = selectedVoice;
            } else {
                console.warn(`No specific voice found for language "${lang}". The browser will use its default based on the 'lang' property.`);
            }
        } catch(e) {
            console.error("Could not get voices for text-to-speech:", e);
        }

        utterance.onstart = () => {
            setIsPlaying(true);
            setActiveId(id);
        };
        
        utterance.onend = () => {
            setIsPlaying(false);
            setActiveId(null);
        };

        utterance.onerror = (e: SpeechSynthesisErrorEvent) => {
            // The 'interrupted' error is expected when one speech is stopped to play another.
            // We can safely ignore it and not log it as a critical error.
            if (e.error === 'interrupted') {
                return;
            }
            console.error("An error occurred during speech synthesis:", e.error);
            setIsPlaying(false);
            setActiveId(null);
        }
        
        window.speechSynthesis.speak(utterance);
    }, [isPlaying, activeId, stop]);


    return { play, stop, isPlaying, activeId };
};