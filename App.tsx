import { useState, useEffect } from 'react';
import { vocabularyData } from './data/vocabulary';
import { grammarData } from './data/grammar';
import { dialoguesData } from './data/dialogues';
import { quizData } from './data/quiz';
import { useLocalStorage } from './utils/useLocalStorage';
import { getDailyWords, getWordOfTheDay } from './utils/helpers';
import { registerServiceWorker, updateReminderInSW } from './utils/notifications';
import { VocabularyCard } from './components/VocabularyCard';
import { WordOfTheDay } from './components/WordOfTheDay';
import { GrammarExercise } from './components/GrammarExercise';
import { DialogueCard } from './components/DialogueCard';
import { QuizMode } from './components/QuizMode';
import { ProgressTracker } from './components/ProgressTracker';
import { Leaderboard } from './components/Leaderboard';
import { WelcomeModal } from './components/WelcomeModal';
import { Navigation } from './components/Navigation';
import { Header } from './components/Header';
import { SplashScreen } from './components/SplashScreen';
import { UserProgress } from './types';

interface ReminderSettings {
  enabled: boolean;
  hour: number;
  minute: number;
}

type TabType = 'vocabulary' | 'grammar' | 'conversation' | 'quiz' | 'progress' | 'leaderboard';

const defaultProgress: UserProgress = {
  totalPoints: 0,
  dailyStreak: 0,
  lastActiveDate: '',
  vocabularyLearned: 0,
  quizzesCompleted: 0,
  grammarCorrect: 0,
  grammarAttempted: 0,
  userName: '',
};

const defaultReminder: ReminderSettings = { enabled: false, hour: 20, minute: 0 };

function App() {
  const [progress, setProgress] = useLocalStorage<UserProgress>('englishAppProgress', defaultProgress);
  const [reminder, setReminder] = useLocalStorage<ReminderSettings>('reminderSettings', defaultReminder);
  const [activeTab, setActiveTab] = useState<TabType>('vocabulary');
  const [isDarkMode, setIsDarkMode] = useState(false);
  const [showSplash, setShowSplash] = useState(true);
  const [currentGrammarIndex, setCurrentGrammarIndex] = useState(0);
  const [currentDialogueIndex, setCurrentDialogueIndex] = useState(0);
  const [learnedVocabIds, setLearnedVocabIds] = useLocalStorage<string[]>('learnedVocabIds', []);

  const dailyWords = getDailyWords(vocabularyData, 5);
  const wordOfTheDay = getWordOfTheDay(vocabularyData);
  const today = new Date().toDateString();

  // Check and update streak
  useEffect(() => {
    if (progress.lastActiveDate !== today) {
      const yesterday = new Date();
      yesterday.setDate(yesterday.getDate() - 1);
      const wasActiveYesterday = progress.lastActiveDate === yesterday.toDateString();
      
      setProgress(prev => ({
        ...prev,
        dailyStreak: wasActiveYesterday ? prev.dailyStreak + 1 : 1,
        lastActiveDate: today,
      }));
    }
  }, []);

  // Register service worker and sync reminder settings
  useEffect(() => {
    registerServiceWorker().then(() => {
      updateReminderInSW({
        enabled: reminder.enabled,
        hour: reminder.hour,
        minute: reminder.minute,
        lastActiveDate: progress.lastActiveDate,
      });
    });
  }, []);

  // Dark mode effect
  useEffect(() => {
    if (isDarkMode) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [isDarkMode]);

  const handleReminderChange = (settings: ReminderSettings) => {
    setReminder(settings);
    updateReminderInSW({ ...settings, lastActiveDate: progress.lastActiveDate });
  };

  const handleWelcomeComplete = (name: string) => {
    setProgress(prev => ({ ...prev, userName: name }));
  };

  const handleVocabLearned = (wordId: string) => {
    if (!learnedVocabIds.includes(wordId)) {
      setLearnedVocabIds(prev => [...prev, wordId]);
      setProgress(prev => ({
        ...prev,
        vocabularyLearned: prev.vocabularyLearned + 1,
        totalPoints: prev.totalPoints + 5,
      }));
    }
  };

  const handleGrammarAnswer = (isCorrect: boolean) => {
    setProgress(prev => ({
      ...prev,
      grammarAttempted: prev.grammarAttempted + 1,
      grammarCorrect: isCorrect ? prev.grammarCorrect + 1 : prev.grammarCorrect,
      totalPoints: isCorrect ? prev.totalPoints + 10 : prev.totalPoints,
    }));
  };

  const handleQuizComplete = (score: number, total: number) => {
    setProgress(prev => ({
      ...prev,
      quizzesCompleted: prev.quizzesCompleted + 1,
      totalPoints: prev.totalPoints + (score * 15),
    }));
  };

  const renderContent = () => {
    switch (activeTab) {
      case 'vocabulary':
        return (
          <div className="space-y-4">
            <WordOfTheDay word={wordOfTheDay} />
            <div style={{ background: '#E1F5EE', borderLeft: '3px solid #1D9E75', borderRadius: 12, padding: '16px 20px' }}>
              <h2 className="font-heading font-semibold" style={{ color: '#085041' }}>📚 Kosakata Hari Ini</h2>
              <p className="text-sm font-body font-light mt-0.5" style={{ color: '#1D9E75' }}>Pelajari 5 kata baru setiap hari!</p>
            </div>
            {dailyWords.map((word) => (
              <VocabularyCard
                key={word.id}
                word={word}
                isLearned={learnedVocabIds.includes(word.id)}
                onLearned={() => handleVocabLearned(word.id)}
              />
            ))}
          </div>
        );

      case 'grammar':
        return (
          <div className="space-y-4">
            <div style={{ background: '#E1F5EE', borderLeft: '3px solid #1D9E75', borderRadius: 12, padding: '16px 20px' }}>
              <h2 className="font-heading font-semibold" style={{ color: '#085041' }}>✍️ Latihan Grammar</h2>
              <p className="text-sm font-body font-light mt-0.5" style={{ color: '#1D9E75' }}>Praktikkan tenses dengan latihan interaktif!</p>
            </div>
            <GrammarExercise
              question={grammarData[currentGrammarIndex]}
              onAnswer={handleGrammarAnswer}
              showNext={currentGrammarIndex < grammarData.length - 1}
              onNext={() => setCurrentGrammarIndex(prev => prev + 1)}
            />
            <div className="flex justify-center gap-2 mt-4">
              {grammarData.map((_, index) => (
                <button
                  key={index}
                  onClick={() => setCurrentGrammarIndex(index)}
                  className="w-3 h-3 rounded-full transition-all"
                  style={{
                    background: currentGrammarIndex === index ? '#1D9E75' : '#E5E0D8',
                    transform: currentGrammarIndex === index ? 'scale(1.15)' : 'scale(1)',
                  }}
                />
              ))}
            </div>
          </div>
        );

      case 'conversation':
        return (
          <div className="space-y-4">
            <div style={{ background: '#E1F5EE', borderLeft: '3px solid #1D9E75', borderRadius: 12, padding: '16px 20px' }}>
              <h2 className="font-heading font-semibold" style={{ color: '#085041' }}>💬 Percakapan</h2>
              <p className="text-sm font-body font-light mt-0.5" style={{ color: '#1D9E75' }}>Pelajari dialog sehari-hari!</p>
            </div>
            <div className="flex justify-center gap-2 mb-4">
              {dialoguesData.map((_, index) => (
                <button
                  key={index}
                  onClick={() => setCurrentDialogueIndex(index)}
                  className="px-4 py-2 text-sm font-medium font-body transition-all duration-200"
                  style={{
                    borderRadius: 20,
                    background: currentDialogueIndex === index ? '#085041' : 'transparent',
                    color: currentDialogueIndex === index ? '#ffffff' : '#6B7280',
                    border: currentDialogueIndex === index ? 'none' : '1px solid #E5E0D8',
                  }}
                >
                  {index + 1}
                </button>
              ))}
            </div>
            <DialogueCard dialogue={dialoguesData[currentDialogueIndex]} />
          </div>
        );

      case 'quiz':
        return (
          <div className="space-y-4">
            <div style={{ background: '#E1F5EE', borderLeft: '3px solid #1D9E75', borderRadius: 12, padding: '16px 20px' }}>
              <h2 className="font-heading font-semibold" style={{ color: '#085041' }}>🧠 Quiz Mode</h2>
              <p className="text-sm font-body font-light mt-0.5" style={{ color: '#1D9E75' }}>Uji kemampuanmu dengan 10 soal!</p>
            </div>
            <QuizMode questions={quizData} onComplete={handleQuizComplete} />
          </div>
        );

      case 'leaderboard':
        return <Leaderboard progress={progress} />;

      case 'progress':
        return (
          <div className="space-y-4">
            <ProgressTracker
              progress={progress}
              totalVocab={vocabularyData.length}
              reminder={reminder}
              onReminderChange={handleReminderChange}
            />
            <div
              className="rounded-2xl p-5"
              style={{ background: '#E1F5EE', borderLeft: '3px solid #1D9E75' }}
            >
              <h3 className="font-heading font-semibold mb-3" style={{ color: '#085041' }}>💡 Tips Belajar</h3>
              <ul className="text-sm font-body space-y-2" style={{ color: '#085041' }}>
                <li>• Pelajari kosakata baru setiap hari</li>
                <li>• Praktikkan grammar secara rutin</li>
                <li>• Dengarkan dan ulangi percakapan</li>
                <li>• Kerjakan quiz untuk mengukur kemampuan</li>
              </ul>
            </div>
          </div>
        );

      default:
        return null;
    }
  };

  if (showSplash) {
    return <SplashScreen onDone={() => setShowSplash(false)} />;
  }

  if (!progress.userName) {
    return <WelcomeModal onComplete={handleWelcomeComplete} />;
  }

  return (
    <div className="min-h-screen" style={{ background: isDarkMode ? '#0a1a16' : '#FAF8F4' }}>
      <Header
        userName={progress.userName}
        streak={progress.dailyStreak}
        isDarkMode={isDarkMode}
        onToggleDarkMode={() => setIsDarkMode(!isDarkMode)}
      />
      <main className="max-w-lg mx-auto px-4 py-4 pb-24">
        <div key={activeTab} className="tab-content">
          {renderContent()}
        </div>
      </main>
      <Navigation activeTab={activeTab} onTabChange={setActiveTab} />
    </div>
  );
}

export default App;