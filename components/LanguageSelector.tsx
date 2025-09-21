
import React, { useState } from 'react';
import { SUPPORTED_LANGUAGES } from '../constants';
import type { Language } from '../types';

interface LanguageSelectorProps {
  onLanguageSelect: (language: Language) => void;
}

const LanguageSelector: React.FC<LanguageSelectorProps> = ({ onLanguageSelect }) => {
  const [selectedLangCode, setSelectedLangCode] = useState<string>('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const language = SUPPORTED_LANGUAGES.find(lang => lang.code === selectedLangCode);
    if (language) {
      onLanguageSelect(language);
    }
  };

  return (
    <div className="mt-8 p-6 bg-gray-800 rounded-lg w-full max-w-md mx-auto text-center border border-gray-700">
      <h3 className="text-lg font-semibold mb-4 text-white">Select Document Language</h3>
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <select
          value={selectedLangCode}
          onChange={(e) => setSelectedLangCode(e.target.value)}
          className="w-full p-3 bg-gray-900 text-white border border-gray-600 rounded-md focus:ring-2 focus:ring-blue-500 focus:outline-none"
        >
          <option value="" disabled>-- Please choose a language --</option>
          {SUPPORTED_LANGUAGES.map(lang => (
            <option key={lang.code} value={lang.code}>{lang.name}</option>
          ))}
        </select>
        <button
          type="submit"
          disabled={!selectedLangCode}
          className="w-full bg-blue-600 text-white font-bold py-3 px-4 rounded-md hover:bg-blue-700 disabled:bg-gray-500 transition-colors"
        >
          Confirm Language & Continue
        </button>
      </form>
    </div>
  );
};

export default LanguageSelector;
