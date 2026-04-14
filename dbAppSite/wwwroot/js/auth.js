// auth.js - Обработка авторизации и регистрации

document.addEventListener('DOMContentLoaded', function () {
    // Открытие модального окна
    var openAuthModalBtn = document.getElementById('openAuthModal');
    if (openAuthModalBtn) {
        openAuthModalBtn.addEventListener('click', function (e) {
            e.preventDefault();
            var authModalEl = document.getElementById('authModal');
            if (authModalEl) {
                var authModal = new bootstrap.Modal(authModalEl);
                authModal.show();
            }
        });
    }

    // ОБРАБОТКА ВХОДА
    var loginSubmitBtn = document.getElementById('loginSubmit');
    if (loginSubmitBtn) {
        loginSubmitBtn.addEventListener('click', function () {
            var email = document.getElementById('loginEmail').value;
            var password = document.getElementById('loginPassword').value;
            var errorElement = document.getElementById('loginError');

            // Валидация
            if (!email || !password) {
                if (errorElement) {
                    errorElement.textContent = 'Заполните все поля';
                    errorElement.style.display = 'block';
                }
                return;
            }

            // Очистка ошибок
            if (errorElement) {
                errorElement.style.display = 'none';
            }

            // Показать индикатор загрузки
            var originalText = loginSubmitBtn.textContent;
            loginSubmitBtn.textContent = 'Загрузка...';
            loginSubmitBtn.disabled = true;

            // AJAX запрос
            fetch('/Auth/Login', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/x-www-form-urlencoded',
                },
                body: 'email=' + encodeURIComponent(email) + '&password=' + encodeURIComponent(password)
            })
                .then(function (response) {
                    return response.json();
                })
                .then(function (data) {
                    // Восстановить кнопку
                    loginSubmitBtn.textContent = originalText;
                    loginSubmitBtn.disabled = false;

                    if (data.success) {
                        alert(data.message || 'Вход выполнен успешно!');
                        setTimeout(function () {
                            location.reload();
                        }, 500);
                    } else {
                        if (errorElement) {
                            errorElement.textContent = data.error || 'Ошибка входа';
                            errorElement.style.display = 'block';
                        }
                    }
                })
                .catch(function (error) {
                    // Восстановить кнопку
                    loginSubmitBtn.textContent = originalText;
                    loginSubmitBtn.disabled = false;

                    if (errorElement) {
                        errorElement.textContent = 'Ошибка соединения с сервером';
                        errorElement.style.display = 'block';
                    }
                });
        });
    }

    // ОБРАБОТКА РЕГИСТРАЦИИ
    var registerSubmitBtn = document.getElementById('registerSubmit');
    if (registerSubmitBtn) {
        registerSubmitBtn.addEventListener('click', function () {
            var lastName = document.getElementById('regLastName').value;
            var firstName = document.getElementById('regFirstName').value;
            var email = document.getElementById('regEmail').value;
            var password = document.getElementById('regPassword').value;
            var confirmPassword = document.getElementById('regConfirmPassword').value;
            var role = document.getElementById('regRole').value;
            var errorElement = document.getElementById('registerError');

            // Валидация
            if (!lastName || !firstName || !email || !password || !confirmPassword || !role) {
                if (errorElement) {
                    errorElement.textContent = 'Заполните все обязательные поля';
                    errorElement.style.display = 'block';
                }
                return;
            }

            if (password !== confirmPassword) {
                if (errorElement) {
                    errorElement.textContent = 'Пароли не совпадают';
                    errorElement.style.display = 'block';
                }
                return;
            }

            if (password.length < 6) {
                if (errorElement) {
                    errorElement.textContent = 'Пароль должен быть не менее 6 символов';
                    errorElement.style.display = 'block';
                }
                return;
            }

            // Проверка email
            var atIndex = email.indexOf('@');
            var dotIndex = email.lastIndexOf('.');
            if (atIndex < 1 || dotIndex < atIndex + 2 || dotIndex + 2 >= email.length) {
                if (errorElement) {
                    errorElement.textContent = 'Введите корректный email';
                    errorElement.style.display = 'block';
                }
                return;
            }

            // Очистка ошибок
            if (errorElement) {
                errorElement.style.display = 'none';
            }

            // Показать индикатор загрузки
            var originalText = registerSubmitBtn.textContent;
            registerSubmitBtn.textContent = 'Регистрация...';
            registerSubmitBtn.disabled = true;

            // AJAX запрос
            fetch('/Auth/Register', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/x-www-form-urlencoded',
                },
                body: 'lastName=' + encodeURIComponent(lastName) +
                    '&firstName=' + encodeURIComponent(firstName) +
                    '&email=' + encodeURIComponent(email) +
                    '&password=' + encodeURIComponent(password) +
                    '&role=' + encodeURIComponent(role) +
                    '&confirmPassword=' + encodeURIComponent(confirmPassword)
            })
                .then(function (response) {
                    return response.json();
                })
                .then(function (data) {
                    // Восстановить кнопку
                    registerSubmitBtn.textContent = originalText;
                    registerSubmitBtn.disabled = false;

                    if (data.success) {
                        alert(data.message || 'Регистрация успешна!');
                        setTimeout(function () {
                            location.reload();
                        }, 500);
                    } else {
                        if (errorElement) {
                            errorElement.textContent = data.error || 'Ошибка регистрации';
                            errorElement.style.display = 'block';
                        }
                    }
                })
                .catch(function (error) {
                    // Восстановить кнопку
                    registerSubmitBtn.textContent = originalText;
                    registerSubmitBtn.disabled = false;

                    if (errorElement) {
                        errorElement.textContent = 'Ошибка соединения с сервером';
                        errorElement.style.display = 'block';
                    }
                });
        });
    }

    // Закрытие модального окна при успешной авторизации
    document.addEventListener('authSuccess', function () {
        var authModal = bootstrap.Modal.getInstance(document.getElementById('authModal'));
        if (authModal) {
            authModal.hide();
        }
    });

    // Обработка клавиши Enter в формах
    document.getElementById('loginEmail')?.addEventListener('keypress', function (e) {
        if (e.key === 'Enter') {
            document.getElementById('loginSubmit').click();
        }
    });

    document.getElementById('loginPassword')?.addEventListener('keypress', function (e) {
        if (e.key === 'Enter') {
            document.getElementById('loginSubmit').click();
        }
    });

    // Очистка форм при закрытии модального окна
    var authModalEl = document.getElementById('authModal');
    if (authModalEl) {
        authModalEl.addEventListener('hidden.bs.modal', function () {
            // Очистка полей
            document.getElementById('loginEmail').value = '';
            document.getElementById('loginPassword').value = '';
            document.getElementById('regLastName').value = '';
            document.getElementById('regFirstName').value = '';
            document.getElementById('regEmail').value = '';
            document.getElementById('regPassword').value = '';
            document.getElementById('regConfirmPassword').value = '';
            document.getElementById('regRole').value = '';

            // Скрыть ошибки
            document.getElementById('loginError').style.display = 'none';
            document.getElementById('registerError').style.display = 'none';

            // Переключить на вкладку входа
            var loginTab = document.getElementById('login-tab');
            var registerTab = document.getElementById('register-tab');
            if (loginTab && registerTab) {
                loginTab.classList.add('active');
                registerTab.classList.remove('active');
                document.getElementById('login').classList.add('show', 'active');
                document.getElementById('register').classList.remove('show', 'active');
            }
        });
    }
});