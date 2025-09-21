
import React, { useState, useCallback, useRef } from 'react';
import { AnalysisResult, AppStep, ChatMessage, Language, RiskFactor } from './types';
import { detectLanguageAndExtractText, analyzeDocument, startChatSession, detectEmotion, getNegotiationSuggestions } from './services/geminiService';
import FileUpload from './components/FileUpload';
import AnalysisDisplay from './components/AnalysisDisplay';
import ChatInterface from './components/ChatInterface';
import Spinner from './components/Spinner';
import { DocumentIcon } from './components/icons/DocumentIcon';
import type { Chat } from '@google/genai';
import { useTextToSpeech } from './hooks/useTextToSpeech';


const App: React.FC = () => {
  const [step, setStep] = useState<AppStep>(AppStep.Upload);
  const [documentText, setDocumentText] = useState<string>('');
  const [language, setLanguage] = useState<Language | null>(null);
  const [analysis, setAnalysis] = useState<AnalysisResult | null>(null);
  const [chatHistory, setChatHistory] = useState<ChatMessage[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [loadingMessage, setLoadingMessage] = useState('');
  const [error, setError] = useState<string | null>(null);

  const chatSessionRef = useRef<Chat | null>(null);
  const { play: playAudio, stop: stopAudio, isPlaying: isAudioPlaying, activeId: activeAudioId } = useTextToSpeech();

  const handleReset = () => {
    setStep(AppStep.Upload);
    setDocumentText('');
    setLanguage(null);
    setAnalysis(null);
    setChatHistory([]);
    setIsLoading(false);
    setLoadingMessage('');
    setError(null);
    chatSessionRef.current = null;
    stopAudio();
  };

  const processDocument = useCallback(async (file: File | string) => {
    setIsLoading(true);
    setError(null);
    setStep(AppStep.Analyzing);

    try {
      setLoadingMessage('Detecting language and extracting text...');
      const { languageCode, languageName, extractedText } = await detectLanguageAndExtractText(file);

      if (!languageCode || !extractedText) {
        setError('Could not automatically detect the language or extract text from the document. Please try a different file or paste the text directly.');
        setStep(AppStep.Upload);
        setIsLoading(false);
        setLoadingMessage('');
        return;
      }
      
      const lang = { code: languageCode, name: languageName };
      setLanguage(lang);
      setDocumentText(extractedText);
      
      setLoadingMessage('Grounding with Google Search, summarizing, and analyzing risks...');
      const analysisResult = await analyzeDocument(extractedText, lang.name);
      setAnalysis(analysisResult);

      setLoadingMessage('Initializing secure chat session...');
      chatSessionRef.current = await startChatSession(extractedText, lang.name);

      setStep(AppStep.Result);

    } catch (e) {
      console.error(e);
      setError('An error occurred during processing. Please try again.');
      setStep(AppStep.Upload);
    } finally {
      setIsLoading(false);
      setLoadingMessage('');
    }
  }, []);

  const handleGetSuggestions = useCallback(async (riskDescription: string) => {
      if (!analysis) return;

      const riskIndex = analysis.riskFactors.findIndex(r => r.description === riskDescription);
      if (riskIndex === -1) return;

      setAnalysis(prev => {
          if (!prev) return null;
          const newRiskFactors = [...prev.riskFactors];
          newRiskFactors[riskIndex] = { ...newRiskFactors[riskIndex], isFetchingSuggestions: true };
          return { ...prev, riskFactors: newRiskFactors };
      });

      try {
          const suggestions = await getNegotiationSuggestions(riskDescription, language?.name ?? 'English');
          setAnalysis(prev => {
              if (!prev) return null;
              const newRiskFactors = [...prev.riskFactors];
              newRiskFactors[riskIndex] = { ...newRiskFactors[riskIndex], suggestions, isFetchingSuggestions: false };
              return { ...prev, riskFactors: newRiskFactors };
          });
      } catch (e) {
          console.error("Failed to get negotiation suggestions", e);
          setError("Sorry, I couldn't get negotiation tips at the moment.");
          setAnalysis(prev => {
              if (!prev) return null;
              const newRiskFactors = [...prev.riskFactors];
              newRiskFactors[riskIndex] = { ...newRiskFactors[riskIndex], isFetchingSuggestions: false };
              return { ...prev, riskFactors: newRiskFactors };
          });
      }
  }, [analysis, language]);

  const handleSendMessage = useCallback(async (message: string) => {
    if (!chatSessionRef.current || !language) {
      setError('Chat session not initialized or language not set.');
      return;
    }

    const detectedEmotion = await detectEmotion(message, language.name);
    const userMessage: ChatMessage = { sender: 'user', text: message, emotion: detectedEmotion };
    setChatHistory(prev => [...prev, userMessage]);

    const emotionContext = `The user seems to be feeling: ${detectedEmotion}. Please tailor your response to be empathetic and appropriate for this emotion. For example, if they are frustrated, be extra patient and clear. If they are curious, be more detailed.`;
    const messageWithContext = `${emotionContext}\n\nUser's Question: "${message}"`;


    try {
      const stream = await chatSessionRef.current.sendMessageStream({ message: messageWithContext });
      
      let botResponse = '';
      const botMessage: ChatMessage = { sender: 'bot', text: '' };
      setChatHistory(prev => [...prev, botMessage]);

      for await (const chunk of stream) {
        botResponse += chunk.text;
        setChatHistory(prev => {
            const newHistory = [...prev];
            newHistory[newHistory.length - 1] = { sender: 'bot', text: botResponse };
            return newHistory;
        });
      }

    } catch (e) {
      console.error(e);
      const errorMessage: ChatMessage = { sender: 'bot', text: 'Sorry, I encountered an error. Please try again.' };
      setChatHistory(prev => [...prev, errorMessage]);
    }
  }, [language]);


  const renderContent = () => {
    if (isLoading) {
        return (
            <div className="flex flex-col items-center justify-center h-full text-center">
                <Spinner />
                <p className="mt-4 text-lg text-gray-300">{loadingMessage}</p>
            </div>
        );
    }

    switch (step) {
      case AppStep.Upload:
        return (
          <FileUpload onFileUpload={processDocument} disabled={isLoading} />
        );
      case AppStep.Result:
        return (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 w-full h-full p-4 md:p-8 overflow-hidden">
            <AnalysisDisplay
              analysis={analysis}
              onPlayAudio={playAudio}
              activeAudioId={activeAudioId}
              languageCode={language?.code ?? 'en'}
              languageName={language?.name ?? 'English'}
              onGetSuggestions={handleGetSuggestions}
            />
            <ChatInterface
              chatHistory={chatHistory}
              onSendMessage={handleSendMessage}
              disabled={isLoading}
              onPlayAudio={playAudio}
              activeAudioId={activeAudioId}
              languageCode={language?.code ?? 'en'}
            />
          </div>
        );
      default:
        return null;
    }
  };


  return (
    <div className="min-h-screen bg-gray-900 text-gray-100 flex flex-col items-center p-4">
      <header className="w-full max-w-7xl mx-auto flex justify-between items-center p-4 border-b border-gray-700">
        <div className="flex items-center gap-3">
          <DocumentIcon className="h-8 w-8 text-blue-400" />
          <h1 className="text-2xl font-bold text-white">Multilingual Legal AI Assistant</h1>
        </div>
        {step === AppStep.Result && (
          <button
            onClick={handleReset}
            className="bg-blue-600 hover:bg-blue-700 text-white font-semibold py-2 px-4 rounded-lg transition-colors duration-200"
          >
            Analyze New Document
          </button>
        )}
      </header>
      <main className="w-full max-w-7xl mx-auto flex-grow flex flex-col items-center justify-center mt-4">
        {error && <div className="text-red-400 bg-red-900/50 p-4 rounded-lg mb-4 w-full max-w-4xl text-center">{error}</div>}
        {renderContent()}
      </main>
    </div>
  );
};

export default App;
