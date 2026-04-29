import { useState } from 'react';
import { userApi, type LoginResponse } from '../api/user';
import { Sparkles } from 'lucide-react';

interface LoginPageProps {
  onLogin: (response: LoginResponse) => void;
}

export default function LoginPage({ onLogin }: LoginPageProps) {
  const [isLogin, setIsLogin] = useState(true);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      if (isLogin) {
        const response = await userApi.login({ username, password });
        onLogin(response);
        } else {
        if (password !== confirmPassword) {
          setError('两次输入的密码不一致');
          setLoading(false);
          return;
        }
        await userApi.register({
          username,
          password,
          displayName: displayName || undefined,
          email: email || undefined,
        });
        // 注册成功后切换到登录页面
        setIsLogin(true);
        setUsername('');
        setPassword('');
        setConfirmPassword('');
        setDisplayName('');
        setEmail('');
        return;
      }
    } catch (err: any) {
      setError(err.response?.data?.message || err.message || '操作失败，请稍后重试');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#f5f5f7] flex flex-col items-center justify-center p-4">
      {/* Logo区域 */}
      <div className="mb-8 flex flex-col items-center">
        <div className="flex items-center gap-4 mb-4">
          <div className="w-16 h-16 bg-white rounded-2xl shadow-[0_4px_20px_rgba(0,0,0,0.08)] flex items-center justify-center">
            <Sparkles className="w-8 h-8 text-primary-500" />
          </div>
          <div className="text-left">
            <h1 className="text-2xl font-bold text-[#1d1d1f]" style={{ fontFamily: '"Source Han Sans CN", "Noto Sans SC", "-apple-system", sans-serif', letterSpacing: '0.05em' }}>
              智能面试平台
            </h1>
            <p className="text-sm text-[#86868b]" style={{ fontFamily: '-apple-system, BlinkMacSystemFont, "SF Pro Text", sans-serif' }}>
              AI驱动的简历分析与模拟面试
            </p>
          </div>
        </div>
      </div>

      {/* 登录/注册卡片 */}
      <div className="w-full max-w-[360px] bg-white rounded-2xl shadow-[0_8px_32px_rgba(0,0,0,0.08)] p-8">
        {/* Tab 切换 */}
        <div className="flex mb-6 bg-[#f5f5f7] rounded-xl p-1">
          <button
            onClick={() => { setIsLogin(true); setError(''); }}
            className={`flex-1 py-2 rounded-lg text-[15px] font-medium transition-all ${
              isLogin
                ? 'bg-white text-[#0071e3] shadow-[0_2px_8px_rgba(0,0,0,0.08)]'
                : 'text-[#86868b] hover:text-[#1d1d1f]'
            }`}
            style={{ fontFamily: '-apple-system, BlinkMacSystemFont, "SF Pro Text", sans-serif' }}
          >
            登录
          </button>
          <button
            onClick={() => { setIsLogin(false); setError(''); }}
            className={`flex-1 py-2 rounded-lg text-[15px] font-medium transition-all ${
              !isLogin
                ? 'bg-white text-[#0071e3] shadow-[0_2px_8px_rgba(0,0,0,0.08)]'
                : 'text-[#86868b] hover:text-[#1d1d1f]'
            }`}
            style={{ fontFamily: '-apple-system, BlinkMacSystemFont, "SF Pro Text", sans-serif' }}
          >
            注册
          </button>
        </div>

        {/* 错误提示 */}
        {error && (
          <div className="mb-5 p-3 bg-[#ffe5e5] border border-[#ffcccc] rounded-lg text-[#e30000] text-[13px]">
            {error}
          </div>
        )}

        {/* 表单 */}
        <form onSubmit={handleSubmit} className="space-y-4">
          {/* 用户名 */}
          <div>
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="w-full px-4 py-2.5 bg-[#f5f5f7] border-0 rounded-lg text-[15px] text-[#1d1d1f] placeholder-[#86868b] outline-none transition-all focus:bg-[#f0f0f5]"
              placeholder="用户名"
              required
              minLength={3}
              maxLength={50}
              style={{ fontFamily: '-apple-system, BlinkMacSystemFont, "SF Pro Text", sans-serif' }}
            />
          </div>

          {/* 注册时的显示名称 */}
          {!isLogin && (
            <div>
              <input
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="w-full px-4 py-2.5 bg-[#f5f5f7] border-0 rounded-lg text-[15px] text-[#1d1d1f] placeholder-[#86868b] outline-none transition-all focus:bg-[#f0f0f5]"
                placeholder="显示名称（选填）"
                maxLength={100}
                style={{ fontFamily: '-apple-system, BlinkMacSystemFont, "SF Pro Text", sans-serif' }}
              />
            </div>
          )}

          {/* 注册时的邮箱 */}
          {!isLogin && (
            <div>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-4 py-2.5 bg-[#f5f5f7] border-0 rounded-lg text-[15px] text-[#1d1d1f] placeholder-[#86868b] outline-none transition-all focus:bg-[#f0f0f5]"
                placeholder="邮箱（选填）"
                style={{ fontFamily: '-apple-system, BlinkMacSystemFont, "SF Pro Text", sans-serif' }}
              />
            </div>
          )}

          {/* 密码 */}
          <div className="relative">
            <input
              type={showPassword ? 'text' : 'password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-4 py-2.5 bg-[#f5f5f7] border-0 rounded-lg text-[15px] text-[#1d1d1f] placeholder-[#86868b] outline-none transition-all focus:bg-[#f0f0f5]"
              placeholder="密码"
              required
              minLength={6}
              maxLength={100}
              style={{ fontFamily: '-apple-system, BlinkMacSystemFont, "SF Pro Text", sans-serif' }}
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-[#86868b] hover:text-[#1d1d1f] text-[13px]"
            >
              {showPassword ? '隐藏' : '显示'}
            </button>
          </div>

          {/* 注册时的确认密码 */}
          {!isLogin && (
            <div>
              <input
                type={showPassword ? 'text' : 'password'}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="w-full px-4 py-2.5 bg-[#f5f5f7] border-0 rounded-lg text-[15px] text-[#1d1d1f] placeholder-[#86868b] outline-none transition-all focus:bg-[#f0f0f5]"
                placeholder="确认密码"
                required
                minLength={6}
                maxLength={100}
                style={{ fontFamily: '-apple-system, BlinkMacSystemFont, "SF Pro Text", sans-serif' }}
              />
            </div>
          )}

          {/* 提交按钮 */}
          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 bg-[#0071e3] text-white text-[15px] font-medium rounded-lg hover:bg-[#0077ed] focus:ring-4 focus:ring-[#0071e3]/20 transition-all disabled:opacity-50 disabled:cursor-not-allowed mt-2"
            style={{ fontFamily: '-apple-system, BlinkMacSystemFont, "SF Pro Text", sans-serif' }}
          >
            {loading ? (
              <span className="flex items-center justify-center">
                <svg className="animate-spin -ml-1 mr-2 h-4 w-4 text-white" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                </svg>
                处理中...
              </span>
            ) : (
              isLogin ? '登录' : '注册'
            )}
          </button>
        </form>

        {/* 提示信息 */}
        <div className="mt-6 text-center text-[13px] text-[#86868b]" style={{ fontFamily: '-apple-system, BlinkMacSystemFont, "SF Pro Text", sans-serif' }}>
          {isLogin ? (
            <p>没有账号？<button onClick={() => { setIsLogin(false); setError(''); }} className="text-[#0071e3] hover:underline">立即注册</button></p>
          ) : (
            <p>已有账号？<button onClick={() => { setIsLogin(true); setError(''); }} className="text-[#0071e3] hover:underline">立即登录</button></p>
          )}
        </div>
      </div>

      {/* 底部信息 */}
      <div className="mt-8 text-center text-[12px] text-[#86868b]" style={{ fontFamily: '-apple-system, BlinkMacSystemFont, "SF Pro Text", sans-serif' }}>
        <p>管理员账号由系统分配，普通用户请先注册</p>
        <p className="mt-2">© 2024 AI Interview. All rights reserved.</p>
      </div>
    </div>
  );
}
