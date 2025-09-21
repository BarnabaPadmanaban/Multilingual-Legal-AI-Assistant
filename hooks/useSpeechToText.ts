import { useState, useEffect, useRef, useCallback } from 'react';

// For browser compatibility
// FIX: Cast window to `any` to access non-standard SpeechRecognition APIs. This resolves errors:
// - Property 'SpeechRecognition' does not exist on type 'Window & typeof globalThis'.
// - Property 'webkitSpeechRecognition' does not exist on type 'Window & typeof globalThis'.
const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
const isSupported = !!SpeechRecognition;

interface SpeechToTextOptions {
    lang: string;
    onTranscriptChange: (transcript: string) => void;
}

export const useSpeechToText = ({ lang, onTranscriptChange }: SpeechToTextOptions) => {
    const [isListening, setIsListening] = useState(false);
    // FIX: Use `any` for the ref type to resolve the name collision error.
    // The 'SpeechRecognition' variable on line 7 shadows the (unavailable) type, causing an error.
    // Using `any` is a pragmatic solution for non-standard browser APIs without global type definitions.
    const recognitionRef = useRef<any | null>(null);

    // Stop listening when component unmounts
    useEffect(() => {
        return () => {
            if (recognitionRef.current) {
                recognitionRef.current.stop();
            }
        };
    }, []);

    const start = useCallback(() => {
        if (isListening || !isSupported) return;
        
        const recognition = new SpeechRecognition();
        recognition.lang = lang;
        recognition.interimResults = true;
        recognition.continuous = false; // We want it to stop after a pause.

        recognition.onresult = (event: any) => {
            let transcript = '';
            for (let i = 0; i < event.results.length; i++) {
                transcript += event.results[i][0].transcript;
            }
            onTranscriptChange(transcript);
        };

        recognition.onerror = (event: any) => {
            if (event.error === 'no-speech') {
                console.log('Speech recognition: No speech detected.');
            } else {
                console.error('Speech recognition error:', event.error);
            }
            setIsListening(false);
        };

        recognition.onend = () => {
            setIsListening(false);
        };

        recognition.start();
        setIsListening(true);
        recognitionRef.current = recognition;
    }, [isListening, lang, onTranscriptChange]);

    const stop = useCallback(() => {
        if (!isListening || !recognitionRef.current) return;
        recognitionRef.current.stop();
        setIsListening(false);
    }, [isListening]);

    const toggleListening = useCallback(() => {
        if (isListening) {
            stop();
        } else {
            start();
        }
    }, [isListening, start, stop]);

    return {
        isListening,
        isSupported,
        toggleListening,
    };
};