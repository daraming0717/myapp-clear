// C:\myapp\public\js\app.js

// 회원가입 폼 핸들러
const registerForm = document.getElementById('registerForm');
if (registerForm) {
  registerForm.addEventListener('submit', async (e) => {
    e.preventDefault();

    const formData = {
      email: document.getElementById('email').value,
      password: document.getElementById('password').value,
      passwordConfirm: document.getElementById('passwordConfirm').value,
      name: document.getElementById('name').value,
      birthDate: document.getElementById('birthDate').value,
      gender: document.getElementById('gender').value,
    };

    try {
      const response = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData),
      });

      const data = await response.json();

      const msgEl = document.getElementById('message');
      if (response.ok) {
        msgEl.innerHTML = `
          <div class="success">
            ${data.message}
            <p>이메일을 확인하여 인증을 완료하세요.</p>
          </div>
        `;
        registerForm.reset();
      } else {
        msgEl.innerHTML = `<div class="error">${data.message}</div>`;
      }
    } catch (error) {
      document.getElementById('message').innerHTML =
        `<div class="error">오류가 발생했습니다: ${error.message}</div>`;
    }
  });
}

// 홈 화면 로직
const userInfoEl = document.getElementById('userInfo');
const logoutBtn = document.getElementById('logoutBtn');

if (userInfoEl) {
  const token = localStorage.getItem('token');
  const user = localStorage.getItem('user');

  // 로그인 안 되어 있으면 로그인 페이지로
  if (!token || !user) {
    window.location.href = '/login.html';
  } else {
    // 사용자 정보 표시
    const userData = JSON.parse(user);
    userInfoEl.innerHTML = `
      <div class="user-card">
        <h2>환영합니다, ${userData.name}님!</h2>
        <p><strong>이메일:</strong> ${userData.email}</p>
      </div>
    `;
  }
}

if (logoutBtn) {
  logoutBtn.addEventListener('click', () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    window.location.href = '/index.html';
  });
}
