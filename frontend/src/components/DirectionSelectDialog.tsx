import { motion, AnimatePresence } from 'framer-motion';
import { X } from 'lucide-react';
import { DIRECTION_CONFIGS, InterviewDirection } from '../types/interview';

interface DirectionSelectDialogProps {
  open: boolean;
  onSelect: (direction: InterviewDirection) => void;
  onCancel: () => void;
}

/**
 * 面试方向选择对话框
 */
export default function DirectionSelectDialog({
  open,
  onSelect,
  onCancel,
}: DirectionSelectDialogProps) {
  if (!open) return null;

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm"
          onClick={onCancel}
        >
          <motion.div
            initial={{ scale: 0.95, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.95, opacity: 0 }}
            className="bg-white dark:bg-slate-800 rounded-2xl shadow-xl w-full max-w-2xl max-h-[80vh] overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* 头部 */}
            <div className="flex items-center justify-between p-6 border-b border-slate-200 dark:border-slate-700">
              <div>
                <h2 className="text-xl font-bold text-slate-900 dark:text-white">选择面试方向</h2>
                <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                  请选择您要面试的岗位方向
                </p>
              </div>
              <button
                onClick={onCancel}
                className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* 方向列表 */}
            <div className="p-6 overflow-y-auto max-h-[60vh]">
              <div className="grid grid-cols-2 gap-4">
                {DIRECTION_CONFIGS.map((config) => (
                  <motion.button
                    key={config.id}
                    onClick={() => onSelect(config.id)}
                    className="p-4 rounded-xl border-2 border-slate-200 dark:border-slate-600 hover:border-primary-500 dark:hover:border-primary-500 bg-white dark:bg-slate-700 text-left transition-all group"
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                  >
                    <div className="flex items-start gap-3">
                      <span className="text-3xl">{config.icon}</span>
                      <div className="flex-1">
                        <h3 className="font-semibold text-slate-900 dark:text-white group-hover:text-primary-600 dark:group-hover:text-primary-400 transition-colors">
                          {config.name}
                        </h3>
                        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                          {config.description}
                        </p>
                        <div className="flex flex-wrap gap-1 mt-2">
                          {config.categories.slice(0, 4).map((category, index) => (
                            <span
                              key={index}
                              className="px-2 py-0.5 bg-slate-100 dark:bg-slate-600 text-slate-600 dark:text-slate-300 text-xs rounded-full"
                            >
                              {category}
                            </span>
                          ))}
                          {config.categories.length > 4 && (
                            <span className="px-2 py-0.5 bg-slate-100 dark:bg-slate-600 text-slate-500 dark:text-slate-400 text-xs rounded-full">
                              +{config.categories.length - 4}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  </motion.button>
                ))}
              </div>
            </div>

            {/* 底部 */}
            <div className="p-4 border-t border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50">
              <p className="text-xs text-slate-500 dark:text-slate-400 text-center">
                面试题目将根据您的简历内容和所选方向自动生成
              </p>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
