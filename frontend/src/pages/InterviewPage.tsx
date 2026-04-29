import {useEffect, useState} from 'react';
import {AnimatePresence, motion} from 'framer-motion';
import {interviewApi} from '../api/interview';
import ConfirmDialog from '../components/ConfirmDialog';
import InterviewConfigPanel from '../components/InterviewConfigPanel';
import InterviewChatPanel from '../components/InterviewChatPanel';
import VoiceInterviewPanel from '../components/voice/VoiceInterviewPanel';
import type {InterviewQuestion, InterviewSession, InterviewDirection} from '../types/interview';
import type {VideoQuestion} from '../api/videoInterview';
import {videoInterviewApi} from '../api/videoInterview';
import {DIRECTION_CONFIGS} from '../types/interview';
import {Keyboard, Mic, Video} from 'lucide-react';
import VideoInterviewPanel from '../components/video/VideoInterviewPanel';

type InterviewStage = 'config' | 'interview';
type InterviewMode = 'text' | 'voice' | 'video';

interface Message {
  type: 'interviewer' | 'user';
  content: string;
  category?: string;
  questionIndex?: number;
}

interface InterviewProps {
  resumeText: string;
  resumeId?: number;
  direction: InterviewDirection;
  onBack: () => void;
  onInterviewComplete: () => void;
}

export default function Interview({ resumeText, resumeId, direction, onBack, onInterviewComplete }: InterviewProps) {
  const [stage, setStage] = useState<InterviewStage>('config');
  const [interviewMode, setInterviewMode] = useState<InterviewMode>('text'); // 新增面试模式
  const [questionCount, setQuestionCount] = useState(8);
  const [session, setSession] = useState<InterviewSession | null>(null);
  const [currentQuestion, setCurrentQuestion] = useState<InterviewQuestion | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [answer, setAnswer] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [isCreating, setIsCreating] = useState(false);
  const [checkingUnfinished, setCheckingUnfinished] = useState(false);
  const [unfinishedSession, setUnfinishedSession] = useState<InterviewSession | null>(null);
  const [showCompleteConfirm, setShowCompleteConfirm] = useState(false);
  const [forceCreateNew, setForceCreateNew] = useState(false);

  // 获取当前方向的配置
  const directionConfig = DIRECTION_CONFIGS.find(d => d.id === direction) || DIRECTION_CONFIGS[0];

  // 检查是否有未完成的面试（组件挂载时和resumeId变化时）
  useEffect(() => {
    if (resumeId) {
      checkUnfinishedSession();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resumeId]);

  const checkUnfinishedSession = async () => {
    if (!resumeId) return;

    setCheckingUnfinished(true);
    try {
      const foundSession = await interviewApi.findUnfinishedSession(resumeId);
      if (foundSession) {
        setUnfinishedSession(foundSession);
      }
    } catch (err) {
      console.error('检查未完成面试失败', err);
    } finally {
      setCheckingUnfinished(false);
    }
  };

  const handleContinueUnfinished = () => {
    if (!unfinishedSession) return;
    setForceCreateNew(false);  // 重置强制创建标志
    restoreSession(unfinishedSession);
    setUnfinishedSession(null);
  };

    const handleStartNew = () => {
    setUnfinishedSession(null);
    setForceCreateNew(true);  // 标记需要强制创建新会话
  };

    const restoreSession = (sessionToRestore: InterviewSession) => {
    setSession(sessionToRestore);

        // 恢复当前问题
    const currentQ = sessionToRestore.questions[sessionToRestore.currentQuestionIndex];
    if (currentQ) {
      setCurrentQuestion(currentQ);

        // 如果当前问题已有答案，显示在输入框中
      if (currentQ.userAnswer) {
        setAnswer(currentQ.userAnswer);
      }

        // 恢复消息历史
      const restoredMessages: Message[] = [];
      for (let i = 0; i <= sessionToRestore.currentQuestionIndex; i++) {
        const q = sessionToRestore.questions[i];
        restoredMessages.push({
          type: 'interviewer',
          content: q.question,
          category: q.category,
          questionIndex: i
        });
        if (q.userAnswer) {
          restoredMessages.push({
            type: 'user',
            content: q.userAnswer
          });
        }
      }
      setMessages(restoredMessages);
    }

        setStage('interview');
  };

    const startInterview = async () => {
    setIsCreating(true);
    setError('');

        try {
      let newSession;

      // 视频模式使用视频会话API，普通/语音模式使用普通会话API
      if (interviewMode === 'video') {
        const videoSession = await videoInterviewApi.createSession({
          resumeText,
          questionCount,
          resumeId,
          direction
        });
        // 转换为通用会话格式供UI使用
        newSession = {
          sessionId: videoSession.sessionId,
          resumeText: resumeText,
          totalQuestions: videoSession.questionCount,
          currentQuestionIndex: videoSession.currentQuestionIndex,
          questions: videoSession.questions.map((q, idx) => ({
            questionIndex: q.index ?? idx,
            question: q.question,
            type: 'PROJECT' as const,  // 视频面试问题统一使用 PROJECT 类型
            category: q.category,
            userAnswer: q.answer ?? null,
            score: q.score ?? null,
            feedback: q.feedback ?? null
          })),
          status: (videoSession.status === 'IN_PROGRESS' ? 'IN_PROGRESS' : 'CREATED') as 'CREATED' | 'IN_PROGRESS' | 'COMPLETED' | 'EVALUATED'
        };
      } else {
        // 创建新面试（如果 forceCreateNew 为 true，则强制创建新会话）
        newSession = await interviewApi.createSession({
          resumeText,
          questionCount,
          resumeId,
          forceCreate: forceCreateNew,
          direction
        });
      }

            // 重置强制创建标志
      setForceCreateNew(false);

            // 如果返回的是未完成的会话（currentQuestionIndex > 0 或已有答案），恢复它
            const hasProgress = newSession.currentQuestionIndex > 0 ||
                          newSession.questions.some(q => q.userAnswer) ||
                          newSession.status === 'IN_PROGRESS';

            if (hasProgress) {
        // 这是恢复的会话
        restoreSession(newSession);
      } else {
        // 全新的会话
        setSession(newSession);

                if (newSession.questions.length > 0) {
          const firstQuestion = newSession.questions[0];
          setCurrentQuestion(firstQuestion);
          setMessages([{
            type: 'interviewer',
            content: firstQuestion.question,
            category: firstQuestion.category,
            questionIndex: 0
          }]);
        }

                setStage('interview');
      }
    } catch (err) {
      setError('创建面试失败，请重试');
      console.error(err);
      setForceCreateNew(false);  // 出错时也重置标志
    } finally {
      setIsCreating(false);
    }
  };

    const handleSubmitAnswer = async () => {
    if (!answer.trim() || !session || !currentQuestion) return;

    setIsSubmitting(true);

    const userMessage: Message = {
      type: 'user',
      content: answer
    };
    setMessages(prev => [...prev, userMessage]);

    try {
      const response = await interviewApi.submitAnswer({
        sessionId: session.sessionId,
        questionIndex: currentQuestion.questionIndex,
        answer: answer.trim()
      });

      setAnswer('');

      if (response.hasNextQuestion && response.nextQuestion) {
        setCurrentQuestion(response.nextQuestion);
        setMessages(prev => [...prev, {
          type: 'interviewer',
          content: response.nextQuestion!.question,
          category: response.nextQuestion!.category,
          questionIndex: response.nextQuestion!.questionIndex
        }]);
      } else {
        // 面试已完成，评估将在后台进行，跳转到面试记录页
        onInterviewComplete();
      }
    } catch (err) {
      setError('提交答案失败，请重试');
      console.error(err);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCompleteEarly = async () => {
    if (!session) return;

    setIsSubmitting(true);
    try {
      await interviewApi.completeInterview(session.sessionId);
      setShowCompleteConfirm(false);
      // 面试已完成，评估将在后台进行，跳转到面试记录页
      onInterviewComplete();
    } catch (err) {
      setError('提前交卷失败，请重试');
      console.error(err);
    } finally {
      setIsSubmitting(false);
    }
  };

    // 语音面试答案提交
  const handleVoiceAnswer = async (voiceAnswer: string) => {
    if (!session || !currentQuestion) return;

    const userMessage: Message = {
      type: 'user',
      content: voiceAnswer
    };
    setMessages(prev => [...prev, userMessage]);

    try {
      const response = await interviewApi.submitAnswer({
        sessionId: session.sessionId,
        questionIndex: currentQuestion.questionIndex,
        answer: voiceAnswer.trim()
      });

      if (response.hasNextQuestion && response.nextQuestion) {
        setCurrentQuestion(response.nextQuestion);
        setMessages(prev => [...prev, {
          type: 'interviewer',
          content: response.nextQuestion!.question,
          category: response.nextQuestion!.category,
          questionIndex: response.nextQuestion!.questionIndex
        }]);
      } else {
        // 面试已完成
        onInterviewComplete();
      }
    } catch (err) {
      setError('提交答案失败，请重试');
      console.error(err);
      throw err;
    }
  };

  // 视频面试答案提交 - 视频面试的答案已在 VideoInterviewPanel 中通过 videoInterviewApi.submitAnswer 保存
  // 这里只更新 UI（追加消息），不重复调用 API
  const handleVideoAnswer = async (videoAnswer: string) => {
    if (!session || !currentQuestion) {
      console.error('[VideoAnswer] Early return: session=', !!session, 'currentQuestion=', !!currentQuestion);
      return;
    }

    console.log('[VideoAnswer] Updating UI with answer (API already called):', { answer: videoAnswer });

    // 只更新消息列表，不调用 API（答案已在 VideoInterviewPanel 中保存）
    const userMessage: Message = {
      type: 'user',
      content: videoAnswer
    };
    setMessages(prev => [...prev, userMessage]);
    // 注意：这里不调用 interviewApi.submitAnswer，避免重复提交
    // 下一题的推进由 VideoInterviewPanel 的"下一题"按钮处理
  };

  // 视频面试推进到下一题 - 只更新 UI，不调用 API
  const handleVideoNextQuestion = (nextQuestion: VideoQuestion) => {
    console.log('[InterviewPage] handleVideoNextQuestion:', nextQuestion);
    // 类型转换：VideoQuestion -> InterviewQuestion
    const iq: InterviewQuestion = {
      questionIndex: nextQuestion.index,
      question: nextQuestion.question,
      type: nextQuestion.category as any,
      category: nextQuestion.category,
      userAnswer: nextQuestion.answer ?? null,
      score: nextQuestion.score ?? null,
      feedback: nextQuestion.feedback ?? null,
    };
    setCurrentQuestion(iq);
    setMessages(prev => [...prev, {
      type: 'interviewer',
      content: nextQuestion.question,
      category: nextQuestion.category,
      questionIndex: nextQuestion.index
    }]);
  };

    // 配置界面
  const renderConfig = () => {
    return (
      <div>
        {/* 面试模式选择 */}
        <div className="mb-6">
          <h3 className="text-lg font-semibold text-slate-700 dark:text-slate-300 mb-3 text-center">
            选择面试模式
          </h3>
          <div className="flex justify-center gap-4">
            <motion.button
              onClick={() => setInterviewMode('text')}
              className={`flex items-center gap-3 px-6 py-4 rounded-xl transition-all ${
                interviewMode === 'text'
                  ? 'bg-primary-500 text-white shadow-lg shadow-primary-500/30'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
            >
              <Keyboard className="w-5 h-5" />
              <div className="text-left">
                <div className="font-semibold">文字面试</div>
                <div className="text-xs opacity-80">键盘输入回答</div>
              </div>
            </motion.button>
            <motion.button
              onClick={() => setInterviewMode('voice')}
              className={`flex items-center gap-3 px-6 py-4 rounded-xl transition-all ${
                interviewMode === 'voice'
                  ? 'bg-primary-500 text-white shadow-lg shadow-primary-500/30'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
            >
              <Mic className="w-5 h-5" />
              <div className="text-left">
                <div className="font-semibold">语音面试</div>
                <div className="text-xs opacity-80">模拟电话面试</div>
              </div>
            </motion.button>
            <motion.button
              onClick={() => setInterviewMode('video')}
              className={`flex items-center gap-3 px-6 py-4 rounded-xl transition-all ${
                interviewMode === 'video'
                  ? 'bg-primary-500 text-white shadow-lg shadow-primary-500/30'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
            >
              <Video className="w-5 h-5" />
              <div className="text-left">
                <div className="font-semibold">视频面试</div>
                <div className="text-xs opacity-80">开启摄像头面试</div>
              </div>
            </motion.button>
          </div>
        </div>

        <InterviewConfigPanel
          questionCount={questionCount}
          onQuestionCountChange={setQuestionCount}
          onStart={startInterview}
          isCreating={isCreating}
          checkingUnfinished={checkingUnfinished}
          unfinishedSession={unfinishedSession}
          onContinueUnfinished={handleContinueUnfinished}
          onStartNew={handleStartNew}
          resumeText={resumeText}
          onBack={onBack}
          error={error}
        />
      </div>
    );
  };

    // 面试对话界面
  const renderInterview = () => {
    if (!session || !currentQuestion) return null;

    // 语音面试模式
    if (interviewMode === 'voice') {
      return (
        <VoiceInterviewPanel
          question={currentQuestion.question}
          questionIndex={currentQuestion.questionIndex}
          totalQuestions={session.totalQuestions}
          onAnswer={handleVoiceAnswer}
          onComplete={handleCompleteEarly}
        />
      );
    }

    // 视频面试模式
    if (interviewMode === 'video') {
      return (
        <VideoInterviewPanel
          question={currentQuestion.question}
          questionIndex={currentQuestion.questionIndex}
          totalQuestions={session.totalQuestions}
          sessionId={session.sessionId}
          direction={direction}
          questionType={currentQuestion.type}
          onAnswer={handleVideoAnswer}
          onNextQuestion={handleVideoNextQuestion}
          onComplete={handleCompleteEarly}
        />
      );
    }

    // 文字面试模式
    return (
      <InterviewChatPanel
        session={session}
        currentQuestion={currentQuestion}
        messages={messages}
        answer={answer}
        onAnswerChange={setAnswer}
        onSubmit={handleSubmitAnswer}
        onCompleteEarly={handleCompleteEarly}
        isSubmitting={isSubmitting}
        showCompleteConfirm={showCompleteConfirm}
        onShowCompleteConfirm={setShowCompleteConfirm}
      />
    );
  };

  const stageSubtitles = {
    config: `${directionConfig.icon} ${directionConfig.name}面试 - 配置您的面试参数`,
    interview: `${directionConfig.icon} ${directionConfig.name}面试 - 认真回答每个问题，展示您的实力`
  };

    return (
    <div className="pb-10">
      {/* 页面头部 */}
        <motion.div
        className="text-center mb-10"
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
      >
            <h1 className="text-3xl font-bold text-slate-900 dark:text-white mb-2 flex items-center justify-center gap-3">
          <div className="w-12 h-12 bg-gradient-to-br from-primary-500 to-primary-600 rounded-xl flex items-center justify-center">
            <span className="text-2xl">{directionConfig.icon}</span>
          </div>
          {directionConfig.name}模拟面试
        </h1>
            <p className="text-slate-500 dark:text-slate-400">{stageSubtitles[stage]}</p>
      </motion.div>

        <AnimatePresence mode="wait" initial={false}>
        {stage === 'config' && (
          <motion.div
            key="config"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            transition={{ duration: 0.3 }}
          >
            {renderConfig()}
          </motion.div>
        )}
        {stage === 'interview' && (
          <motion.div
            key="interview"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.3 }}
          >
            {renderInterview()}
          </motion.div>
        )}
      </AnimatePresence>

        {/* 提前交卷确认对话框 */}
      <ConfirmDialog
        open={showCompleteConfirm}
        title="提前交卷"
        message="确定要提前交卷吗？未回答的问题将按0分计算。"
        confirmText="确定交卷"
        cancelText="取消"
        confirmVariant="warning"
        loading={isSubmitting}
        onConfirm={handleCompleteEarly}
        onCancel={() => setShowCompleteConfirm(false)}
      />
    </div>
  );
}
