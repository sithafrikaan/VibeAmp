/**
 * VibeAmp • Flow-State Pomodoro Coding Timer
 * Configurable work/break cycles and ambient break transition.
 */
class PomodoroEngine {
  constructor(ultraBlurEngine) {
    this.ultraBlur = ultraBlurEngine;
    this.isEnabled = false;
    this.workMinutes = 25;
    this.breakMinutes = 5;

    this.state = 'work'; // 'work' | 'break'
    this.secondsRemaining = this.workMinutes * 60;
    this.timerInterval = null;
    this.isRunning = false;

    this.headerBadge = document.getElementById('pomodoro-header-badge');
    this.timeDisplay = document.getElementById('pomodoro-time-display');
    this.stateDisplay = document.getElementById('pomodoro-state-display');
    this.breakOverlay = document.getElementById('pomodoro-break-overlay');
  }

  init(config = {}) {
    this.isEnabled = config.isEnabled === true;
    this.workMinutes = config.workMinutes || 25;
    this.breakMinutes = config.breakMinutes || 5;
    this.secondsRemaining = this.workMinutes * 60;
    this.updateUI();
  }

  toggleEnabled(state) {
    this.isEnabled = state !== undefined ? state : !this.isEnabled;
    if (this.headerBadge) {
      this.headerBadge.style.display = this.isEnabled ? 'inline-flex' : 'none';
    }
    if (!this.isEnabled) {
      this.pause();
      if (this.breakOverlay) this.breakOverlay.classList.remove('active');
    }
    return this.isEnabled;
  }

  start() {
    if (this.isRunning) return;
    this.isRunning = true;
    this.timerInterval = setInterval(() => this.tick(), 1000);
    this.updateUI();
  }

  pause() {
    this.isRunning = false;
    if (this.timerInterval) {
      clearInterval(this.timerInterval);
      this.timerInterval = null;
    }
    this.updateUI();
  }

  togglePlayPause() {
    if (this.isRunning) {
      this.pause();
    } else {
      this.start();
    }
  }

  reset() {
    this.pause();
    this.state = 'work';
    this.secondsRemaining = this.workMinutes * 60;
    if (this.breakOverlay) this.breakOverlay.classList.remove('active');
    this.updateUI();
  }

  setWorkDuration(minutes) {
    this.workMinutes = Math.max(1, Math.min(120, minutes));
    if (this.state === 'work' && !this.isRunning) {
      this.secondsRemaining = this.workMinutes * 60;
    }
    this.updateUI();
  }

  setBreakDuration(minutes) {
    this.breakMinutes = Math.max(1, Math.min(60, minutes));
    if (this.state === 'break' && !this.isRunning) {
      this.secondsRemaining = this.breakMinutes * 60;
    }
    this.updateUI();
  }

  tick() {
    if (this.secondsRemaining > 0) {
      this.secondsRemaining--;
    } else {
      if (this.state === 'work') {
        this.state = 'break';
        this.secondsRemaining = this.breakMinutes * 60;
        if (this.breakOverlay) this.breakOverlay.classList.add('active');
        if (this.ultraBlur) this.ultraBlur.setSpeed(0.08);
      } else {
        this.state = 'work';
        this.secondsRemaining = this.workMinutes * 60;
        if (this.breakOverlay) this.breakOverlay.classList.remove('active');
      }
    }
    this.updateUI();
  }

  updateUI() {
    const mins = Math.floor(this.secondsRemaining / 60);
    const secs = this.secondsRemaining % 60;
    const formatted = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;

    if (this.timeDisplay) {
      this.timeDisplay.textContent = formatted;
    }
    if (this.stateDisplay) {
      this.stateDisplay.textContent = this.state === 'work' ? 'FOCUS' : 'BREAK';
    }
    if (this.headerBadge) {
      this.headerBadge.classList.toggle('running', this.isRunning);
      this.headerBadge.classList.toggle('break-mode', this.state === 'break');
      this.headerBadge.style.display = this.isEnabled ? 'inline-flex' : 'none';
    }
  }
}

window.PomodoroEngine = PomodoroEngine;
