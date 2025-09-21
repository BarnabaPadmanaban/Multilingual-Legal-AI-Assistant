
import React, { useState } from 'react';
import type { AnalysisResult, Language, LinkSafetyStatus, Deadline } from '../types';
import { SpeakerIcon } from './icons/SpeakerIcon';
import { RiskIcon } from './icons/RiskIcon';
import { LinkIcon } from './icons/LinkIcon';
import { ShieldCheckIcon } from './icons/ShieldCheckIcon';
import { ShieldExclamationIcon } from './icons/ShieldExclamationIcon';
import { SparklesIcon } from './icons/SparklesIcon';
import { CopyIcon } from './icons/CopyIcon';
import { GlobeIcon } from './icons/GlobeIcon';
import { TranslateIcon } from './icons/TranslateIcon';
import { CalendarIcon } from './icons/CalendarIcon';
import Spinner from './Spinner';
import { translateAnalysis } from '../services/geminiService';
import { SUPPORTED_LANGUAGES } from '../constants';

interface AnalysisDisplayProps {
  analysis: AnalysisResult | null;
  onPlayAudio: (id: string, text: string, lang: string) => void;
  activeAudioId: string | null;
  languageCode: string;
  languageName: string;
  onGetSuggestions: (riskDescription: string) => void;
}

const RiskScoreBar: React.FC<{ score: number }> = ({ score }) => {
    const scorePercentage = (score / 10) * 100;
    const scoreColor = score > 6 ? 'bg-red-500' : score > 3 ? 'bg-yellow-500' : 'bg-green-500';

    return (
        <div className="w-full">
            <div className="flex justify-between mb-1">
                <span className="text-base font-medium text-white">Overall Risk Score</span>
                <span className={`text-sm font-medium ${score > 6 ? 'text-red-400' : score > 3 ? 'text-yellow-400' : 'text-green-400'}`}>{score} / 10</span>
            </div>
            <div className="w-full bg-gray-700 rounded-full h-2.5">
                <div className={`${scoreColor} h-2.5 rounded-full transition-all duration-500`} style={{ width: `${scorePercentage}%` }}></div>
            </div>
        </div>
    );
};

const CopyButton: React.FC<{ textToCopy: string }> = ({ textToCopy }) => {
    const [copied, setCopied] = useState(false);
    const handleCopy = () => {
        navigator.clipboard.writeText(textToCopy);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
    };

    return (
        <button
            onClick={handleCopy}
            className="text-gray-400 hover:text-blue-400 transition-colors flex-shrink-0 p-1 opacity-0 group-hover:opacity-100"
            aria-label="Copy suggestion"
        >
            <CopyIcon className={`w-5 h-5 ${copied ? 'text-green-400' : ''}`} />
        </button>
    );
};


const AnalysisDisplay: React.FC<AnalysisDisplayProps> = ({ analysis, onPlayAudio, activeAudioId, languageCode, languageName, onGetSuggestions }) => {
  const [translatedAnalysis, setTranslatedAnalysis] = useState<AnalysisResult | null>(null);
  const [isTranslating, setIsTranslating] = useState(false);
  const [targetLang, setTargetLang] = useState<Language | null>(null);
  const [translationError, setTranslationError] = useState<string | null>(null);
  
  const handleTranslate = async () => {
    if (!targetLang || !analysis) return;
    setIsTranslating(true);
    setTranslationError(null);
    try {
        const translated = await translateAnalysis(analysis, targetLang.name, languageName);
        setTranslatedAnalysis(translated);
    } catch (e) {
        console.error("Translation failed", e);
        setTranslationError("Sorry, translation failed. Please try again.");
    } finally {
        setIsTranslating(false);
    }
  };

  const handleShowOriginal = () => {
    setTranslatedAnalysis(null);
    setTargetLang(null);
    setTranslationError(null);
  };
  
  const handleAddToCalendar = (deadline: Deadline) => {
    const { title, date, description } = deadline;
    // Google Calendar URL format requires YYYYMMDDTHHMMSSZ/YYYYMMDDTHHMMSSZ
    // For an all-day event, we just need YYYYMMDD/YYYYMMDD+1
    // A simpler approach is to just use YYYYMMDD
    const startDate = date.replace(/-/g, '');
    const googleCalendarUrl = `https://www.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(title)}&dates=${startDate}/${startDate}&details=${encodeURIComponent(description)}`;
    window.open(googleCalendarUrl, '_blank');
  };
  
  if (!analysis) {
    return (
      <div className="bg-gray-800 rounded-2xl p-6 h-full flex items-center justify-center">
        <p className="text-gray-400">Analysis will be displayed here.</p>
      </div>
    );
  }
  
  const displayAnalysis = translatedAnalysis || analysis;
  const displayLanguageCode = targetLang?.code || languageCode;
  
  const riskLevelStyles = {
    High: { border: 'border-red-500', text: 'text-red-400', bg: 'bg-red-900/50' },
    Medium: { border: 'border-yellow-500', text: 'text-yellow-400', bg: 'bg-yellow-900/50' },
    Low: { border: 'border-green-500', text: 'text-green-400', bg: 'bg-green-900/50' },
  };
  
  const sortedRisks = [...(displayAnalysis.riskFactors || [])].sort((a, b) => {
    const order = { 'High': 0, 'Medium': 1, 'Low': 2 };
    return order[a.riskLevel] - order[b.riskLevel];
  });


  return (
    <div className="bg-gray-800/50 border border-gray-700 rounded-2xl p-6 overflow-y-auto h-[calc(100vh-150px)] space-y-8">
      <div>
        <h2 className="text-2xl font-bold text-white mb-6 border-b border-gray-600 pb-4">Document Analysis</h2>
        
        <div className="bg-gray-900/50 p-4 rounded-lg mb-6">
            <div className="flex items-center justify-between gap-4 flex-wrap">
                <div className="flex items-center gap-3">
                    <TranslateIcon className="w-6 h-6 text-gray-300" />
                    <h4 className="font-semibold text-white">Translate Analysis</h4>
                </div>
                <div className="flex items-center gap-2">
                    <select
                        onChange={(e) => {
                            const lang = SUPPORTED_LANGUAGES.find(l => l.code === e.target.value);
                            setTargetLang(lang || null);
                        }}
                        value={targetLang?.code || ''}
                        className="bg-gray-800 border border-gray-600 rounded-md py-1.5 px-3 text-white focus:ring-2 focus:ring-blue-500 focus:outline-none"
                    >
                        <option value="" disabled>Select Language</option>
                        {SUPPORTED_LANGUAGES.filter(l => l.code !== languageCode).map(lang => (
                            <option key={lang.code} value={lang.code}>{lang.name}</option>
                        ))}
                    </select>
                    <button
                        onClick={handleTranslate}
                        disabled={!targetLang || isTranslating}
                        className="bg-blue-600 text-white font-semibold py-1.5 px-4 rounded-md hover:bg-blue-700 disabled:bg-gray-500 disabled:cursor-not-allowed transition-colors flex items-center gap-2"
                    >
                        {isTranslating ? <Spinner className="w-5 h-5" /> : 'Translate'}
                    </button>
                    {translatedAnalysis && (
                        <button onClick={handleShowOriginal} className="text-gray-300 hover:text-white font-semibold py-1.5 px-3">
                           &times; Show Original
                        </button>
                    )}
                </div>
            </div>
            {translationError && <p className="text-red-400 text-sm mt-2 text-center">{translationError}</p>}
        </div>

        <div className="flex items-center justify-between mb-3">
            <h3 className="text-xl font-semibold text-blue-300">Document Summary</h3>
            <button
                onClick={() => onPlayAudio('summary', displayAnalysis.summary, displayLanguageCode)}
                className="text-gray-400 hover:text-blue-400 transition-colors"
                aria-label="Read summary aloud"
            >
                <SpeakerIcon className={`w-6 h-6 ${activeAudioId === 'summary' ? 'text-blue-400' : ''}`} />
            </button>
        </div>
        <p className="text-gray-300 leading-relaxed bg-gray-900/50 p-4 rounded-lg">{displayAnalysis.summary}</p>
      </div>

      {displayAnalysis.riskScore != null && displayAnalysis.riskFactors && (
        <div>
            <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-3">
                    <RiskIcon className="w-7 h-7 text-yellow-300"/>
                    <h3 className="text-xl font-semibold text-yellow-300">Risk Analysis</h3>
                </div>
                 <button
                    onClick={() => onPlayAudio('risk-score', `The overall risk score is ${displayAnalysis.riskScore} out of 10.`, displayLanguageCode)}
                    className="text-gray-400 hover:text-yellow-400 transition-colors"
                    aria-label="Read risk score aloud"
                >
                    <SpeakerIcon className={`w-6 h-6 ${activeAudioId === 'risk-score' ? 'text-yellow-400' : ''}`} />
                </button>
            </div>
            <div className="bg-gray-900/50 p-4 rounded-lg mb-6">
                <RiskScoreBar score={displayAnalysis.riskScore} />
            </div>
             <div className="space-y-4">
                {sortedRisks.map((risk, index) => {
                    const styles = riskLevelStyles[risk.riskLevel];
                    return (
                        <div key={index} className={`p-4 rounded-lg border-l-4 ${styles.border} ${styles.bg}`}>
                            <div className="flex items-start justify-between gap-4">
                                <div>
                                    <h4 className={`font-semibold ${styles.text} text-lg mb-1`}>{risk.riskLevel} Risk</h4>
                                    <p className="text-gray-300">{risk.description}</p>
                                </div>
                                <button
                                    onClick={() => onPlayAudio(`risk-${index}`, `${risk.riskLevel} Risk. ${risk.description}`, displayLanguageCode)}
                                    className="text-gray-400 hover:text-yellow-400 transition-colors flex-shrink-0 pt-1"
                                    aria-label={`Read risk ${index + 1} aloud`}
                                >
                                    <SpeakerIcon className={`w-5 h-5 ${activeAudioId === `risk-${index}` ? 'text-yellow-400' : ''}`} />
                                </button>
                            </div>
                            {(risk.riskLevel === 'High' || risk.riskLevel === 'Medium') && !risk.suggestions && (
                                <div className="mt-4">
                                    <button
                                        onClick={() => onGetSuggestions(risk.description)}
                                        disabled={risk.isFetchingSuggestions}
                                        className="flex items-center gap-2 text-sm bg-blue-600/20 hover:bg-blue-600/40 text-blue-300 font-semibold py-1 px-3 rounded-full transition-colors duration-200 disabled:opacity-50 disabled:cursor-wait"
                                    >
                                        {risk.isFetchingSuggestions ? (
                                            <>
                                                <Spinner />
                                                <span>Generating...</span>
                                            </>
                                        ) : (
                                            <>
                                                <SparklesIcon className="w-4 h-4" />
                                                <span>Get Negotiation Tips</span>
                                            </>
                                        )}
                                    </button>
                                </div>
                            )}
                             {risk.suggestions && risk.suggestions.length > 0 && (
                                <div className="mt-4 pt-4 border-t border-gray-700 space-y-3">
                                    <h5 className="font-semibold text-blue-300 text-base">Suggested Actions:</h5>
                                    {risk.suggestions.map((s, sIndex) => (
                                        <div key={sIndex} className="flex items-start justify-between gap-4 group bg-gray-900/50 p-3 rounded-lg">
                                            <p className="text-gray-300 text-sm">{s.suggestion}</p>
                                            <div className="flex items-center flex-shrink-0">
                                                <button
                                                    onClick={() => onPlayAudio(`risk-${index}-suggestion-${sIndex}`, s.suggestion, displayLanguageCode)}
                                                    className="text-gray-400 hover:text-blue-400 transition-colors p-1 opacity-0 group-hover:opacity-100"
                                                    aria-label="Read suggestion aloud"
                                                >
                                                    <SpeakerIcon className={`w-5 h-5 ${activeAudioId === `risk-${index}-suggestion-${sIndex}` ? 'text-blue-400' : ''}`} />
                                                </button>
                                                <CopyButton textToCopy={s.suggestion} />
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    );
                })}
            </div>
        </div>
      )}

      {displayAnalysis.deadlines && displayAnalysis.deadlines.length > 0 && (
        <div>
            <div className="flex items-center gap-3 mb-4">
                <CalendarIcon className="w-7 h-7 text-purple-300" />
                <h3 className="text-xl font-semibold text-purple-300">Key Dates & Deadlines</h3>
            </div>
            <div className="space-y-4">
                {displayAnalysis.deadlines.map((deadline, index) => (
                    <div key={index} className="bg-gray-900/50 p-4 rounded-lg border-l-4 border-purple-500">
                        <div className="flex items-center justify-between gap-4 mb-2 flex-wrap">
                            <h4 className="font-semibold text-white text-lg">{deadline.title}</h4>
                             <span className="font-mono text-sm bg-purple-900/50 text-purple-300 py-1 px-3 rounded-full">{deadline.date}</span>
                        </div>
                        <p className="text-gray-300 mb-4">{deadline.description}</p>
                        <button 
                            onClick={() => handleAddToCalendar(deadline)}
                            className="flex items-center gap-2 text-sm bg-blue-600/20 hover:bg-blue-600/40 text-blue-300 font-semibold py-1 px-3 rounded-full transition-colors duration-200"
                        >
                            <CalendarIcon className="w-4 h-4" />
                            Add to Google Calendar
                        </button>
                    </div>
                ))}
            </div>
        </div>
      )}

      {displayAnalysis.linkSafetyAnalysis && displayAnalysis.linkSafetyAnalysis.length > 0 && (
        <div>
            <div className="flex items-center gap-3 mb-4">
                <LinkIcon className="w-7 h-7 text-green-300" />
                <h3 className="text-xl font-semibold text-green-300">Link Safety Analysis</h3>
            </div>
            <div className="space-y-4">
                {displayAnalysis.linkSafetyAnalysis.map((link, index) => {
                    const statusStyles: Record<LinkSafetyStatus, { Icon: React.FC<any>, color: string, text: string }> = {
                        Safe: { Icon: ShieldCheckIcon, color: 'text-green-400', text: 'Safe' },
                        Suspicious: { Icon: ShieldExclamationIcon, color: 'text-yellow-400', text: 'Suspicious' },
                        Malicious: { Icon: ShieldExclamationIcon, color: 'text-red-400', text: 'Malicious' },
                    };
                    const { Icon, color, text } = statusStyles[link.safety];
                    return (
                        <div key={index} className="bg-gray-900/50 p-4 rounded-lg">
                            <div className="flex items-center justify-between gap-4 mb-2 flex-wrap">
                                <a href={link.url} target="_blank" rel="noopener noreferrer" className="font-mono text-sm text-blue-400 hover:underline break-all" title={link.url}>
                                    {link.url}
                                </a>
                                <div className={`flex items-center gap-2 text-sm font-semibold ${color} flex-shrink-0`}>
                                    <Icon className="w-5 h-5" />
                                    <span>{text}</span>
                                </div>
                            </div>
                            <p className="text-gray-300">{link.explanation}</p>
                        </div>
                    );
                })}
            </div>
        </div>
      )}

      <div>
        <h3 className="text-xl font-semibold text-blue-300 mb-4">Key Clause Explanations</h3>
        <div className="space-y-4">
          {displayAnalysis.clauses?.map((clause, index) => (
            <div key={index} className="bg-gray-900/50 p-4 rounded-lg border-l-4 border-blue-500">
              <div className="flex items-center justify-between mb-2">
                <h4 className="font-semibold text-white text-lg">{clause.title}</h4>
                <button
                    onClick={() => onPlayAudio(`clause-${index}`, `${clause.title}. ${clause.explanation}`, displayLanguageCode)}
                    className="text-gray-400 hover:text-blue-400 transition-colors"
                    aria-label={`Read clause ${clause.title} aloud`}
                >
                    <SpeakerIcon className={`w-6 h-6 ${activeAudioId === `clause-${index}` ? 'text-blue-400' : ''}`} />
                </button>
              </div>
              <p className="text-gray-300">{clause.explanation}</p>
            </div>
          ))}
        </div>
      </div>
      
      {displayAnalysis.groundingSources && displayAnalysis.groundingSources.length > 0 && (
          <div>
              <div className="flex items-center gap-3 mb-4">
                  <GlobeIcon className="w-7 h-7 text-gray-300" />
                  <h3 className="text-xl font-semibold text-gray-300">Sources</h3>
              </div>
              <div className="bg-gray-900/50 p-4 rounded-lg space-y-3">
                  <p className="text-sm text-gray-400">The analysis was grounded using information from the following web pages:</p>
                  <ul className="list-disc list-inside space-y-2">
                      {displayAnalysis.groundingSources.map((source, index) => (
                          <li key={index} className="text-sm">
                              <a href={source.uri} target="_blank" rel="noopener noreferrer" className="text-blue-400 hover:underline break-all" title={source.uri}>
                                  {source.title || source.uri}
                              </a>
                          </li>
                      ))}
                  </ul>
              </div>
          </div>
      )}

    </div>
  );
};

export default AnalysisDisplay;