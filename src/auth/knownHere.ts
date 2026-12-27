/** Whether somebody has signed in on this browser before: they get the sign-in form, everybody else the sign-up form. */
const KEY = 'gld_account_seen_v1';

export function rememberAccountHere(): void {
  try {
    localStorage.setItem(KEY, '1');
  } catch {
    // private windows without storage: the sign-up form simply comes first
  }
}

export function firstAuthTab(): 'LOGIN' | 'REGISTER' {
  try {
    return localStorage.getItem(KEY) === '1' ? 'LOGIN' : 'REGISTER';
  } catch {
    return 'REGISTER';
  }
}
