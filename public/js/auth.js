/**
 * Authentication Helper Functions
 * Shared logic for auth pages
 */

 // Import API object

/**
 * Check if user is authenticated and redirect if needed
 */
async function checkAuth(redirectIfLoggedIn = false) {
  try {
    const user = await window.API.Auth.getCurrentUser();



    if (user && redirectIfLoggedIn) {
      // User is logged in, redirect to home
      const params = new URLSearchParams(window.location.search);
      const redirect = params.get('redirect') || '/index.html';
      console.log('User is logged in, redirecting to:', redirect);
      window.location.href = redirect;
      return null;
    }

    if (!user && !redirectIfLoggedIn) {
      // User not logged in, redirect to login
      console.log('User not logged in, redirecting to login');
      window.location.href = '/login.html?redirect=' + encodeURIComponent(window.location.pathname);
      return null;
    }

    return user;
  } catch (error) {
    console.error('Auth check error:', error);
    return null;
  }
}

/**
 * Validate email format
 */
function validateEmail(email) {
  const re = /^\S+@\S+\.\S+$/;
  return re.test(email);
}

/**
 * Validate password strength
 */
function validatePassword(password) {
  return password.length >= 8;
}

/**
 * Validate username
 */
function validateUsername(username) {
  return username.length >= 3 && username.length <= 30;
}

/**
 * Show form error
 */
function showFormError(elementId, message) {
  const errorEl = document.getElementById(elementId);
  if (errorEl) {
    errorEl.textContent = message;
    errorEl.style.display = 'block';
  }
}

/**
 * Hide form error
 */
function hideFormError(elementId) {
  const errorEl = document.getElementById(elementId);
  if (errorEl) {
    errorEl.textContent = '';
    errorEl.style.display = 'none';
  }
}

/**
 * Set button loading state
 */
function setButtonLoading(buttonEl, loading) {
  if (loading) {
    buttonEl.disabled = true;
    buttonEl.dataset.originalText = buttonEl.textContent;
    buttonEl.innerHTML = '<span class="spinner"></span> Loading...';
  } else {
    buttonEl.disabled = false;
    buttonEl.textContent = buttonEl.dataset.originalText || buttonEl.textContent;
  }
}

// Export to window
window.AuthHelper = {
  checkAuth,
  validateEmail,
  validatePassword,
  validateUsername,
  showFormError,
  hideFormError,
  setButtonLoading
};
