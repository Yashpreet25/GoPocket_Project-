import { useState, useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { authSlice, toastSlice } from '../store/slices';
import { useUIOverlay } from '../context/UIOverlayContext';
import { Modal, Tabs, FormField } from './ui/ReusableUI';

/**
 * AuthModal providing both Sign In and Create Account (Registration) forms
 * with field-level validation, password strength meter, and Guest access.
 */
export function AuthModal() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const registeredUsers = useSelector((state) => state.auth.registeredUsers);
  const { authModalOpen, authInitialTab, authRedirectPath, closeAuthModal } = useUIOverlay();

  const [tab, setTab] = useState(authInitialTab || 'login');
  const [loginId, setLoginId] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState({});

  useEffect(() => {
    setTab(authInitialTab || 'login');
    setErrors({});
  }, [authInitialTab, authModalOpen]);

  const getPasswordStrength = (pwd) => {
    if (!pwd) return { label: '', score: 0, color: 'transparent' };
    let score = 0;
    if (pwd.length >= 6) score += 1;
    if (/[A-Z]/.test(pwd) && /[0-9]/.test(pwd)) score += 1;
    if (/[^A-Za-z0-9]/.test(pwd) || pwd.length >= 10) score += 1;
    if (score <= 1) return { label: 'Weak', score: 33, color: 'var(--red-danger)' };
    if (score === 2) return { label: 'Medium', score: 66, color: 'var(--yellow-warning)' };
    return { label: 'Strong', score: 100, color: 'var(--green-success)' };
  };

  const finishAuth = (displayUser, toastText) => {
    dispatch(toastSlice.actions.addToast({ type: 'success', text: toastText }));
    const redirect = authRedirectPath;
    closeAuthModal();
    if (redirect) {
      navigate(redirect);
    }
    return displayUser;
  };

  const handleLoginSubmit = (e) => {
    e.preventDefault();
    const nextErrors = {};
    const trimmed = loginId.trim();
    if (!trimmed) {
      nextErrors.loginId = 'Username or email is required.';
    }
    if (password.length < 4) {
      nextErrors.password = 'Password must be at least 4 characters.';
    }
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    const matched = registeredUsers.find(
      (u) => u.email.toLowerCase() === trimmed.toLowerCase() || u.name.toLowerCase() === trimmed.toLowerCase()
    );
    if (matched && matched.password !== password) {
      setErrors({ password: 'Incorrect password for registered account.' });
      return;
    }

    const displayName = matched ? matched.name : trimmed;
    dispatch(authSlice.actions.login({ user: displayName, remember: rememberMe }));
    finishAuth(displayName, `Welcome back, ${displayName}!`);
  };

  const handleRegisterSubmit = (e) => {
    e.preventDefault();
    const nextErrors = {};
    if (fullName.trim().length < 2) {
      nextErrors.fullName = 'Family / Traveler name must be at least 2 characters.';
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      nextErrors.email = 'Please enter a valid email address.';
    } else if (registeredUsers.some((u) => u.email.toLowerCase() === email.trim().toLowerCase())) {
      nextErrors.email = 'An account with this email already exists. Please Sign In.';
    }
    if (password.length < 6) {
      nextErrors.password = 'Password must be at least 6 characters.';
    }
    if (confirmPassword !== password) {
      nextErrors.confirmPassword = 'Passwords do not match.';
    }
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    dispatch(
      authSlice.actions.registerUser({
        name: fullName.trim(),
        email: email.trim(),
        password,
        remember: rememberMe
      })
    );
    finishAuth(fullName.trim(), `Account created! Welcome, ${fullName.trim()}.`);
  };

  const handleGuest = () => {
    dispatch(authSlice.actions.login({ user: 'Guest Traveler', remember: false }));
    finishAuth('Guest Traveler', 'Signed in as Guest Traveler.');
  };

  const strength = getPasswordStrength(password);

  return (
    <Modal
      isOpen={authModalOpen}
      onClose={closeAuthModal}
      title="GoPocket Traveler Account"
      icon="fa-solid fa-user-shield"
      maxWidth="460px"
    >
      <div style={{ marginBottom: '1.25rem' }}>
        <Tabs
          activeTab={tab}
          onChange={(next) => {
            setTab(next);
            setErrors({});
          }}
          tabs={[
            { id: 'login', label: 'Sign In', icon: 'fa-solid fa-right-to-bracket' },
            { id: 'register', label: 'Create Account', icon: 'fa-solid fa-user-plus' }
          ]}
        />
      </div>

      {tab === 'login' ? (
        <form onSubmit={handleLoginSubmit} noValidate>
          <FormField id="auth-login-id" label="Traveler ID or Email" icon="fa-solid fa-user" error={errors.loginId}>
            <input
              id="auth-login-id"
              type="text"
              className="input-control"
              placeholder="e.g. sharma.family@example.com"
              value={loginId}
              onChange={(e) => setLoginId(e.target.value)}
            />
          </FormField>

          <FormField id="auth-login-pwd" label="Password" icon="fa-solid fa-lock" error={errors.password}>
            <input
              id="auth-login-pwd"
              type={showPassword ? 'text' : 'password'}
              className="input-control"
              style={{ paddingRight: '2.5rem' }}
              placeholder="Enter password (min 4 chars)"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <button
              type="button"
              className="toggle-password"
              onClick={() => setShowPassword(!showPassword)}
              aria-label="Toggle password visibility"
            >
              <i className={`fa-solid ${showPassword ? 'fa-eye-slash' : 'fa-eye'}`}></i>
            </button>
          </FormField>

          <label className="remember-me">
            <input
              type="checkbox"
              checked={rememberMe}
              onChange={(e) => setRememberMe(e.target.checked)}
            />
            Keep me signed in on this browser
          </label>

          <button type="submit" className="login-btn">
            <i className="fa-solid fa-right-to-bracket"></i> Sign In
          </button>
        </form>
      ) : (
        <form onSubmit={handleRegisterSubmit} noValidate>
          <FormField id="auth-reg-name" label="Family / Full Name" icon="fa-solid fa-id-card" error={errors.fullName}>
            <input
              id="auth-reg-name"
              type="text"
              className="input-control"
              placeholder="e.g. Aarav Sharma"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
            />
          </FormField>

          <FormField id="auth-reg-email" label="Email Address" icon="fa-solid fa-envelope" error={errors.email}>
            <input
              id="auth-reg-email"
              type="email"
              className="input-control"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </FormField>

          <FormField id="auth-reg-pwd" label="Password" icon="fa-solid fa-lock" error={errors.password}>
            <input
              id="auth-reg-pwd"
              type={showPassword ? 'text' : 'password'}
              className="input-control"
              placeholder="Minimum 6 characters"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </FormField>

          {password && (
            <div style={{ marginTop: '-0.6rem', marginBottom: '1rem' }}>
              <div className="progress-bar-bg" style={{ height: '6px' }}>
                <div
                  style={{
                    width: `${strength.score}%`,
                    height: '100%',
                    background: strength.color,
                    transition: 'width 0.3s ease'
                  }}
                ></div>
              </div>
              <span style={{ fontSize: '0.72rem', color: strength.color, fontWeight: 700 }}>
                Password strength: {strength.label}
              </span>
            </div>
          )}

          <FormField
            id="auth-reg-confirm"
            label="Confirm Password"
            icon="fa-solid fa-shield-halved"
            error={errors.confirmPassword}
          >
            <input
              id="auth-reg-confirm"
              type={showPassword ? 'text' : 'password'}
              className="input-control"
              placeholder="Re-enter password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
            />
          </FormField>

          <button type="submit" className="login-btn">
            <i className="fa-solid fa-user-plus"></i> Create Account & Sign In
          </button>
        </form>
      )}

      <button type="button" className="guest-btn" onClick={handleGuest}>
        <i className="fa-solid fa-user-secret"></i> Continue as Guest Traveler
      </button>
    </Modal>
  );
}
