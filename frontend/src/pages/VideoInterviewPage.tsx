import { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowLeft, FileText, Star, Clock, CheckCircle, AlertCircle, Brain, Eye, Mic, Handshake, Zap, MessageSquare, Volume2, Gauge } from 'lucide-react';
import VideoInterviewPanel from '../components/video/VideoInterviewPanel';
import { videoInterviewApi, type VideoSession, type VideoQuestion, type VideoInterviewReport, type DimensionScore } from '../api/videoInterview';
import type { InterviewDirection } from '../types/interview';

type InterviewStage = 'loading' | 'interview' | 'report';

interface VideoInterviewPageProps {
  resumeText: string;
  resumeId?: number;
  direction: InterviewDirection;
  onBack: () => void;
  onInterviewComplete: () => void;
}

export default function VideoInterviewPage({
  resumeText,
  resumeId,
  direction,
  onBack,
  onInterviewComplete,
}: VideoInterviewPageProps) {
  const [stage, setStage] = useState<InterviewStage>('loading');
  const [session, setSession] = useState<VideoSession | null>(null);
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [currentQuestion, setCurrentQuestion] = useState<VideoQuestion | null>(null);
  const [report, setReport] = useState<VideoInterviewReport | null>(null);
  const [error, setError] = useState<string | null>(null);

  // 创建视频面试会话
  const createSession = useCallback(async () => {
    setError(null);
    try {
      const newSession = await videoInterviewApi.createSession({
        resumeText,
        questionCount: 8,
        resumeId,
        direction,
      });

      setSession(newSession);

      if (newSession.questions && newSession.questions.length > 0) {
        setCurrentQuestion(newSession.questions[0]);
        setCurrentQuestionIndex(0);
      }

      setStage('interview');
    } catch (err) {
      console.error('创建视频面试会话失败:', err);
      setError('创建面试会话失败，请重试');
    }
  }, [resumeText, resumeId, direction]);

  // 组件挂载时创建会话
  useEffect(() => {
    createSession();
  }, [createSession]);

  // 处理面试完成（提前结束或正常完成）
  const handleComplete = useCallback(async () => {
    if (!session) return;

    try {
      await videoInterviewApi.completeInterview(session.sessionId);
      const interviewReport = await videoInterviewApi.getReport(session.sessionId);
      setReport(interviewReport);
      setStage('report');
    } catch (err) {
      console.error('完成面试失败:', err);
      setError('完成面试失败，请重试');
    }
  }, [session]);

  // 返回按钮
  const handleBack = useCallback(() => {
    onBack();
  }, [onBack]);

  // 加载界面
  const renderLoading = () => (
    <div className="flex flex-col items-center justify-center min-h-[70vh]">
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="text-center"
      >
        <div className="w-20 h-20 border-4 border-primary-200 border-t-primary-500 rounded-full animate-spin mx-auto mb-6" />
        <h3 className="text-2xl font-semibold text-slate-700 dark:text-slate-300 mb-3">
          正在准备视频面试
        </h3>
        <p className="text-slate-500 dark:text-slate-400">
          正在连接服务器，请稍候...
        </p>
      </motion.div>
    </div>
  );

  // 报告界面
  const renderReport = () => {
    if (!report) return null;

    // 8维度配置
    const dimensionConfig: Record<string, { icon: React.ElementType; color: string; gradient: string }> = {
      'technical_accuracy': { icon: Brain, color: 'text-blue-600', gradient: 'from-blue-500 to-blue-600' },
      'completeness': { icon: CheckCircle, color: 'text-emerald-600', gradient: 'from-emerald-500 to-emerald-600' },
      'logicality': { icon: Zap, color: 'text-amber-600', gradient: 'from-amber-500 to-amber-600' },
      'clarity': { icon: MessageSquare, color: 'text-purple-600', gradient: 'from-purple-500 to-purple-600' },
      'eye_contact': { icon: Eye, color: 'text-rose-600', gradient: 'from-rose-500 to-rose-600' },
      'body_language': { icon: Handshake, color: 'text-cyan-600', gradient: 'from-cyan-500 to-cyan-600' },
      'speaking_pace': { icon: Gauge, color: 'text-indigo-600', gradient: 'from-indigo-500 to-indigo-600' },
      'volume_confidence': { icon: Volume2, color: 'text-teal-600', gradient: 'from-teal-500 to-teal-600' },
    };

    const getScoreColor = (score: number) => {
      if (score >= 85) return { bg: 'bg-emerald-500', text: 'text-emerald-600', label: '优秀' };
      if (score >= 70) return { bg: 'bg-blue-500', text: 'text-blue-600', label: '良好' };
      if (score >= 60) return { bg: 'bg-amber-500', text: 'text-amber-600', label: '一般' };
      return { bg: 'bg-red-500', text: 'text-red-600', label: '需提升' };
    };

    return (
      <div className="max-w-4xl mx-auto pb-12">
        {/* 页面头部 */}
        <motion.div
          className="text-center mb-8"
          initial={{ opacity: 0, y: -24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4 }}
        >
          <div className="w-20 h-20 bg-gradient-to-br from-green-400 to-green-600 rounded-2xl flex items-center justify-center mx-auto mb-6 shadow-xl shadow-green-500/30">
            <CheckCircle className="w-10 h-10 text-white" />
          </div>
          <h1 className="text-3xl font-bold text-slate-900 dark:text-white mb-3">
            面试完成
          </h1>
          <p className="text-slate-500 dark:text-slate-400">
            感谢您的参与，以下是您的面试评估报告
          </p>
          {report.evaluationModel && (
            <p className="text-sm text-slate-400 dark:text-slate-500 mt-2">
              AI评估模型：{report.evaluationModel}
              {report.evaluationTimeMs && ` · 评估耗时 ${(report.evaluationTimeMs / 1000).toFixed(1)}s`}
            </p>
          )}
        </motion.div>

        {/* 总分卡片 */}
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1, duration: 0.4 }}
          className="bg-gradient-to-br from-primary-500 to-primary-600 rounded-2xl p-8 text-white mb-8 shadow-xl shadow-primary-500/30"
        >
          <div className="flex items-center justify-between">
            <div>
              <p className="text-primary-100 mb-2 text-sm font-medium">综合得分</p>
              <p className="text-6xl font-bold">{report.totalScore}</p>
            </div>
            <div className="text-right max-w-md">
              <p className="text-primary-100 text-sm mb-2 font-medium">面试官点评</p>
              <p className="text-lg font-medium leading-relaxed">{report.overallComment}</p>
            </div>
          </div>
        </motion.div>

        {/* 8维度评估 */}
        {report.dimensionScores && report.dimensionScores.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.15, duration: 0.4 }}
            className="bg-white dark:bg-slate-800 rounded-2xl shadow-xl border border-slate-100 dark:border-slate-700 p-6 mb-8"
          >
            <h2 className="text-xl font-semibold text-slate-900 dark:text-white mb-6 flex items-center gap-2">
              <Brain className="w-6 h-6 text-primary-500" />
              多维度能力评估
            </h2>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {report.dimensionScores.map((dim, index) => {
                const config = dimensionConfig[dim.dimension] || { icon: Star, color: 'text-slate-600', gradient: 'from-slate-500 to-slate-600' };
                const Icon = config.icon;
                const scoreInfo = getScoreColor(dim.score);
                return (
                  <motion.div
                    key={dim.dimension}
                    initial={{ opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ delay: 0.2 + index * 0.05 }}
                    className="bg-gradient-to-br from-slate-50 to-slate-100 dark:from-slate-700/50 dark:to-slate-700 rounded-xl p-4 border border-slate-200 dark:border-slate-600"
                  >
                    <div className="flex items-center gap-2 mb-3">
                      <div className={`w-8 h-8 rounded-lg bg-gradient-to-br ${config.gradient} flex items-center justify-center shadow-sm`}>
                        <Icon className="w-4 h-4 text-white" />
                      </div>
                      <span className="text-xs font-medium text-slate-500 dark:text-slate-400 truncate">
                        {dim.dimensionName}
                      </span>
                    </div>
                    <div className="flex items-end gap-2">
                      <span className="text-3xl font-bold text-slate-800 dark:text-white">
                        {dim.score}
                      </span>
                      <span className={`text-xs font-medium ${scoreInfo.text} mb-1`}>
                        {scoreInfo.label}
                      </span>
                    </div>
                    <div className="mt-2 h-1.5 bg-slate-200 dark:bg-slate-600 rounded-full overflow-hidden">
                      <motion.div
                        className={`h-full ${scoreInfo.bg} rounded-full`}
                        initial={{ width: 0 }}
                        animate={{ width: `${dim.score}%` }}
                        transition={{ duration: 0.8, delay: 0.3 + index * 0.05 }}
                      />
                    </div>
                    {dim.comment && (
                      <p className="mt-2 text-xs text-slate-500 dark:text-slate-400 leading-relaxed line-clamp-2">
                        {dim.comment}
                      </p>
                    )}
                  </motion.div>
                );
              })}
            </div>
          </motion.div>
        )}

        {/* 改进建议 */}
        {report.improvementSuggestions && (
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2, duration: 0.4 }}
            className="bg-gradient-to-br from-amber-50 to-orange-50 dark:from-amber-900/20 dark:to-orange-900/20 rounded-2xl border border-amber-200 dark:border-amber-800 p-6 mb-8"
          >
            <h2 className="text-lg font-semibold text-amber-800 dark:text-amber-200 mb-4 flex items-center gap-2">
              <AlertCircle className="w-5 h-5" />
              改进建议
            </h2>
            <ul className="space-y-2">
              {typeof report.improvementSuggestions === 'string'
                ? report.improvementSuggestions.split('；').filter(Boolean).map((suggestion, index) => (
                  <li key={index} className="flex items-start gap-2 text-amber-700 dark:text-amber-300">
                    <span className="w-1.5 h-1.5 bg-amber-500 rounded-full mt-2 flex-shrink-0" />
                    <span className="text-sm leading-relaxed">{suggestion}</span>
                  </li>
                ))
                : report.improvementSuggestions.map((suggestion, index) => (
                  <li key={index} className="flex items-start gap-2 text-amber-700 dark:text-amber-300">
                    <span className="w-1.5 h-1.5 bg-amber-500 rounded-full mt-2 flex-shrink-0" />
                    <span className="text-sm leading-relaxed">{suggestion}</span>
                  </li>
                ))
              }
            </ul>
          </motion.div>
        )}

        {/* 分项得分 */}
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.25, duration: 0.4 }}
          className="grid grid-cols-3 gap-6 mb-8"
        >
          <div className="bg-white dark:bg-slate-800 rounded-xl p-5 shadow-lg border border-slate-100 dark:border-slate-700">
            <div className="flex items-center gap-4 mb-3">
              <div className="w-12 h-12 bg-gradient-to-br from-blue-100 to-blue-200 dark:from-blue-900/50 dark:to-blue-800/50 rounded-xl flex items-center justify-center shadow-sm">
                <Star className="w-6 h-6 text-blue-600 dark:text-blue-400" />
              </div>
              <div>
                <p className="text-sm text-slate-500 dark:text-slate-400 font-medium">技术能力</p>
                <p className="text-3xl font-bold text-slate-900 dark:text-white">
                  {report.scoreBreakdown.technicalScore}
                </p>
              </div>
            </div>
          </div>

          <div className="bg-white dark:bg-slate-800 rounded-xl p-5 shadow-lg border border-slate-100 dark:border-slate-700">
            <div className="flex items-center gap-4 mb-3">
              <div className="w-12 h-12 bg-gradient-to-br from-green-100 to-green-200 dark:from-green-900/50 dark:to-green-800/50 rounded-xl flex items-center justify-center shadow-sm">
                <FileText className="w-6 h-6 text-green-600 dark:text-green-400" />
              </div>
              <div>
                <p className="text-sm text-slate-500 dark:text-slate-400 font-medium">沟通表达</p>
                <p className="text-3xl font-bold text-slate-900 dark:text-white">
                  {report.scoreBreakdown.communicationScore}
                </p>
              </div>
            </div>
          </div>

          <div className="bg-white dark:bg-slate-800 rounded-xl p-5 shadow-lg border border-slate-100 dark:border-slate-700">
            <div className="flex items-center gap-4 mb-3">
              <div className="w-12 h-12 bg-gradient-to-br from-purple-100 to-purple-200 dark:from-purple-900/50 dark:to-purple-800/50 rounded-xl flex items-center justify-center shadow-sm">
                <Clock className="w-6 h-6 text-purple-600 dark:text-purple-400" />
              </div>
              <div>
                <p className="text-sm text-slate-500 dark:text-slate-400 font-medium">项目经验</p>
                <p className="text-3xl font-bold text-slate-900 dark:text-white">
                  {report.scoreBreakdown.projectScore}
                </p>
              </div>
            </div>
          </div>
        </motion.div>

        {/* 问题评估详情 */}
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3, duration: 0.4 }}
          className="bg-white dark:bg-slate-800 rounded-2xl shadow-xl border border-slate-100 dark:border-slate-700 overflow-hidden"
        >
          <div className="p-6 border-b border-slate-100 dark:border-slate-700">
            <h2 className="text-xl font-semibold text-slate-900 dark:text-white">
              问题评估详情
            </h2>
          </div>

          <div className="divide-y divide-slate-100 dark:divide-slate-700">
            {report.questionEvaluations.map((evaluation, index) => (
              <div key={index} className="p-6">
                <div className="flex items-start gap-5">
                  <div className="flex-shrink-0">
                    <div className="w-10 h-10 bg-gradient-to-br from-primary-100 to-primary-200 dark:from-primary-900/50 dark:to-primary-800/50 rounded-full flex items-center justify-center shadow-sm">
                      <span className="text-sm font-bold text-primary-600 dark:text-primary-400">
                        {evaluation.index + 1}
                      </span>
                    </div>
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold text-slate-900 dark:text-white mb-3 text-lg leading-relaxed">
                      {evaluation.question}
                    </p>
                    <p className="text-sm text-slate-600 dark:text-slate-400 mb-4 leading-relaxed">
                      <span className="font-semibold text-slate-700 dark:text-slate-300">您的回答：</span>
                      {evaluation.answer}
                    </p>
                    <div className="flex items-center gap-4">
                      <span className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-primary-100 dark:bg-primary-900/50 text-primary-700 dark:text-primary-300 rounded-lg text-sm font-semibold shadow-sm">
                        <Star className="w-4 h-4" />
                        {evaluation.score}分
                      </span>
                    </div>
                    {evaluation.feedback && (
                      <p className="mt-4 text-sm text-slate-600 dark:text-slate-400 bg-slate-50 dark:bg-slate-700/50 rounded-xl p-4 leading-relaxed">
                        <span className="font-semibold text-slate-700 dark:text-slate-300">评价：</span>
                        {evaluation.feedback}
                      </p>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </motion.div>

        {/* 操作按钮 */}
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.4, duration: 0.4 }}
          className="mt-8 flex justify-center gap-4"
        >
          <motion.button
            onClick={handleBack}
            className="flex items-center gap-2 px-8 py-4 bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-xl font-semibold hover:bg-slate-200 dark:hover:bg-slate-600 transition-all duration-200 shadow-md"
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
          >
            <ArrowLeft className="w-5 h-5" />
            返回
          </motion.button>
          <motion.button
            onClick={onInterviewComplete}
            className="flex items-center gap-2 px-8 py-4 bg-primary-500 text-white rounded-xl font-semibold hover:bg-primary-600 transition-all duration-200 shadow-lg shadow-primary-500/30 hover:shadow-xl hover:shadow-primary-500/40"
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
          >
            查看面试记录
          </motion.button>
        </motion.div>
      </div>
    );
  };

  // 错误提示
  const renderError = () => (
    <div className="flex flex-col items-center justify-center min-h-[70vh]">
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="text-center max-w-md"
      >
        <div className="w-20 h-20 bg-red-100 dark:bg-red-900/30 rounded-2xl flex items-center justify-center mx-auto mb-6 shadow-lg">
          <AlertCircle className="w-10 h-10 text-red-600 dark:text-red-400" />
        </div>
        <h3 className="text-2xl font-semibold text-slate-700 dark:text-slate-300 mb-3">
          加载失败
        </h3>
        <p className="text-slate-500 dark:text-slate-400 mb-8">{error}</p>
        <div className="flex justify-center gap-4">
          <motion.button
            onClick={handleBack}
            className="flex items-center gap-2 px-8 py-3.5 bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-xl font-semibold hover:bg-slate-200 dark:hover:bg-slate-600 transition-all duration-200 shadow-md"
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
          >
            <ArrowLeft className="w-5 h-5" />
            返回
          </motion.button>
          <motion.button
            onClick={createSession}
            className="flex items-center gap-2 px-8 py-3.5 bg-primary-500 text-white rounded-xl font-semibold hover:bg-primary-600 transition-all duration-200 shadow-lg shadow-primary-500/30 hover:shadow-xl hover:shadow-primary-500/40"
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
          >
            重试
          </motion.button>
        </div>
      </motion.div>
    </div>
  );

  return (
    <div className="pb-12">
      <AnimatePresence mode="wait" initial={false}>
        {stage === 'loading' && (
          <motion.div
            key="loading"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            {error ? renderError() : renderLoading()}
          </motion.div>
        )}

        {stage === 'interview' && session && currentQuestion && (
          <motion.div
            key="interview"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            {/* 顶部导航栏 */}
            <div className="flex items-center justify-between mb-6 px-2">
              <motion.button
                onClick={handleBack}
                className="flex items-center gap-2 px-4 py-2.5 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-all duration-200 font-medium"
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
              >
                <ArrowLeft className="w-5 h-5" />
                退出面试
              </motion.button>
              <div className="text-sm text-slate-500 dark:text-slate-400 font-medium px-3 py-1.5 bg-slate-100 dark:bg-slate-800 rounded-lg">
                视频面试 · {direction}
              </div>
            </div>

            {/* 视频面试面板 */}
            <VideoInterviewPanel
              question={currentQuestion.question}
              questionIndex={currentQuestionIndex}
              totalQuestions={session.questions.length}
              sessionId={session.sessionId}
              direction={direction}
              onComplete={handleComplete}
            />
          </motion.div>
        )}

        {stage === 'report' && (
          <motion.div
            key="report"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            {renderReport()}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
