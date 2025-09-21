import React, { useState, useRef, useEffect } from 'react';
import type { ChatMessage } from '../types';
import { BotIcon } from './icons/BotIcon';
import { UserIcon } from './icons/UserIcon';
import { SpeakerIcon } from './icons/SpeakerIcon';
import { MicrophoneIcon } from './icons/MicrophoneIcon';
import { useSpeechToText } from '../hooks/useSpeechToText';

interface ChatInterfaceProps {
  chatHistory: ChatMessage[];
  onSendMessage: (message: string) => void;
  disabled: boolean;
  onPlayAudio: (id: string, text: string, lang: string) => void;
  activeAudioId: string | null;
  languageCode: string;
}

const ChatInterface: React.FC<ChatInterfaceProps> = ({ chatHistory, onSendMessage, disabled, onPlayAudio, activeAudioId, languageCode }) => {
  const [input, setInput] = useState('');
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const { isListening, isSupported, toggleListening } = useSpeechToText({
    lang: languageCode,
    onTranscriptChange: setInput,
  });

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(scrollToBottom, [chatHistory]);

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (input.trim() && !disabled) {
      onSendMessage(input.trim());
      setInput('');
    }
  };

  return (
    <div className="bg-gray-800/50 border border-gray-700 rounded-2xl flex flex-col h-[calc(100vh-150px)]">
      <h2 className="text-2xl font-bold text-white p-6 border-b border-gray-700">Ask Questions</h2>
      <div className="flex-grow p-6 overflow-y-auto">
        <div className="space-y-6">
          {chatHistory.map((msg, index) => (
            <div key={index} className={`flex items-start gap-4 ${msg.sender === 'user' ? 'justify-end' : 'justify-start'}`}>
              {msg.sender === 'bot' && <BotIcon className="w-8 h-8 flex-shrink-0 text-blue-400 mt-1" />}
              <div className={`flex flex-col gap-1 group ${msg.sender === 'user' ? 'items-end' : 'items-start'}`}>
                <div className={`flex items-center gap-2 ${msg.sender === 'user' ? 'flex-row-reverse' : 'flex-row'}`}>
                    <div className={`max-w-md p-4 rounded-2xl ${msg.sender === 'user' ? 'bg-blue-600 text-white rounded-br-none' : 'bg-gray-700 text-gray-200 rounded-bl-none'}`}>
                        <p className="whitespace-pre-wrap">{msg.text}</p>
                    </div>
                    <button 
                        onClick={() => onPlayAudio(`chat-${index}`, msg.text, languageCode)} 
                        className="opacity-0 group-hover:opacity-100 transition-opacity text-gray-400 hover:text-blue-400 self-center" 
                        aria-label="Read message aloud"
                    >
                        <SpeakerIcon className={`w-5 h-5 ${activeAudioId === `chat-${index}` ? 'text-blue-400' : ''}`} />
                    </button>
                </div>
              </div>
              {msg.sender === 'user' && <UserIcon className="w-8 h-8 flex-shrink-0 text-gray-300 mt-1" />}
            </div>
          ))}
        </div>
        <div ref={messagesEndRef} />
      </div>
      <form onSubmit={handleSend} className="p-6 border-t border-gray-700">
        <div className="flex items-center bg-gray-900 rounded-lg border border-gray-600 focus-within:ring-2 focus-within:ring-blue-500">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask about a specific clause..."
            className="w-full bg-transparent p-4 text-white placeholder-gray-400 focus:outline-none"
            disabled={disabled}
          />
           {isSupported && (
            <button
              type="button"
              onClick={toggleListening}
              disabled={disabled}
              className="p-2 text-gray-400 hover:text-white transition-colors disabled:opacity-50"
              aria-label={isListening ? 'Stop listening' : 'Start voice input'}
            >
              <MicrophoneIcon className={`w-6 h-6 ${isListening ? 'text-red-500 animate-pulse' : ''}`} />
            </button>
          )}
          <button
            type="submit"
            disabled={disabled || !input.trim()}
            className="m-2 p-2 bg-blue-600 rounded-md hover:bg-blue-700 disabled:bg-gray-500 disabled:cursor-not-allowed transition-colors"
          >
            <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6 text-white transform rotate-90" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8"/>
            </svg>
          </button>
        </div>
      </form>
    </div>
  );
};

export default ChatInterface;