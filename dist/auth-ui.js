const eye = visible => `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>${visible ? '<path d="m3 3 18 18"/>' : ''}</svg>`;

export function showAuthForm({ register = false, modal, firebase, onSuccess, email = '' }) {
  const passwordField = (id, label, repeat = false) => `<div class="auth-field"><label for="${id}">${label}</label><div class="password-field"><input id="${id}" name="${repeat ? 'confirmPassword' : 'password'}" type="password" ${register ? 'minlength="6"' : ''} autocomplete="${register ? 'new-password' : 'current-password'}" ${register && !repeat ? 'aria-describedby="password-hint"' : ''} required><button type="button" class="password-toggle" data-password="${id}" aria-label="Pokaż ${repeat ? 'powtórzone hasło' : 'hasło'}" aria-controls="${id}" aria-pressed="false">${eye(false)}</button></div>${register && !repeat ? '<small id="password-hint" class="field-hint">Minimum 6 znaków.</small>' : ''}</div>`;
  modal(`<h2>${register ? 'Zacznijmy razem ♡' : 'Miło Cię widzieć ♡'}</h2><p>${register ? 'Utwórz konto i miej swoje treningi zawsze przy sobie.' : 'Zaloguj się, aby mieć treningi przy sobie.'}</p><form id="auth-form"><div class="auth-field"><label for="auth-email">E-mail</label><input id="auth-email" name="email" type="email" autocomplete="email" required></div>${passwordField('auth-password', 'Hasło')}${register ? passwordField('auth-confirm-password', 'Powtórz hasło', true) : ''}<p id="auth-error" class="auth-error" role="alert" aria-live="polite"></p><button class="primary" type="submit">${register ? 'Utwórz konto' : 'Zaloguj się'}</button><div class="auth-switch"><span>${register ? 'Masz już konto?' : 'Nie masz jeszcze konta?'}</span><button class="text-btn" type="button" id="switch-auth">${register ? 'Zaloguj się' : 'Utwórz konto'}</button></div></form>`);
  const form = document.querySelector('#auth-form');
  const emailInput = form.querySelector('[name="email"]');
  emailInput.value = email;
  const password = form.querySelector('[name="password"]');
  const confirm = form.querySelector('[name="confirmPassword"]');
  const error = form.querySelector('#auth-error');
  const checkMatch = () => {
    if (!confirm) return true;
    confirm.setCustomValidity(confirm.value && confirm.value !== password.value ? 'Hasła muszą być takie same.' : '');
    return confirm.validity.valid;
  };
  password.addEventListener('input', () => { checkMatch(); error.textContent = ''; });
  confirm?.addEventListener('input', () => { checkMatch(); error.textContent = ''; });
  form.querySelectorAll('[data-password]').forEach(button => {
    button.onclick = () => {
      const input = form.querySelector('#' + button.dataset.password);
      const visible = input.type === 'password';
      input.type = visible ? 'text' : 'password';
      button.setAttribute('aria-pressed', String(visible));
      button.setAttribute('aria-label', `${visible ? 'Ukryj' : 'Pokaż'} ${input === confirm ? 'powtórzone hasło' : 'hasło'}`);
      button.innerHTML = eye(visible);
    };
  });
  form.querySelector('#switch-auth').onclick = () => showAuthForm({ register: !register, modal, firebase, onSuccess, email: emailInput.value });
  form.onsubmit = async event => {
    event.preventDefault();
    if (!checkMatch() || !form.reportValidity()) { confirm?.reportValidity(); return; }
    const buttons = form.querySelectorAll('button');
    const submit = form.querySelector('[type="submit"]');
    const originalText = submit.textContent;
    buttons.forEach(button => { button.disabled = true; });
    submit.textContent = register ? 'Tworzenie konta…' : 'Logowanie…';
    error.textContent = '';
    try {
      const action = register ? firebase.createUserWithEmailAndPassword : firebase.signInWithEmailAndPassword;
      await action(firebase.auth, emailInput.value.trim(), password.value);
      onSuccess();
    } catch (err) {
      error.textContent = ({
        'auth/invalid-credential': 'Niepoprawny e-mail lub hasło.',
        'auth/invalid-email': 'Wpisz poprawny adres e-mail.',
        'auth/email-already-in-use': 'Ten adres ma już konto. Przejdź do logowania.',
        'auth/weak-password': 'Hasło musi mieć co najmniej 6 znaków. Jeśli projekt wymaga silniejszego hasła, dodaj cyfry i znaki specjalne.',
        'auth/password-does-not-meet-requirements': 'Hasło nie spełnia zasad projektu. Użyj także wielkiej litery, cyfry i znaku specjalnego.',
        'auth/operation-not-allowed': 'Logowanie e-mailem i hasłem jest wyłączone w Firebase Authentication.',
        'auth/network-request-failed': 'Sprawdź połączenie z internetem i spróbuj ponownie.',
        'auth/too-many-requests': 'Zbyt wiele prób. Spróbuj ponownie później.'
      })[err.code] || (register ? 'Nie udało się utworzyć konta. Spróbuj ponownie.' : 'Nie udało się zalogować. Spróbuj ponownie.');
    } finally {
      buttons.forEach(button => { button.disabled = false; });
      submit.textContent = originalText;
    }
  };
}
