// Модуль для управления тестами
const TestModule = (function () {
    // Глобальные переменные для теста
    let currentTest = null;
    let currentQuestions = [];
    let currentQuestionIndex = 0;
    let userAnswers = {};
    let timerInterval = null;
    let timeLeft = 0;
    let testStartTime = null;

    // DOM элементы
    let takeTestModal, testModalTitle, testNameElement, testTimeElement,
        maxAttemptsElement, testTimerElement, testQuestionsContainer,
        prevQuestionBtn, nextQuestionBtn, finishTestBtn;

    // Инициализация модуля
    function init() {
        console.log('✅ TestModule инициализирован');

        // Получаем конфигурацию
        const config = window.courseDetailsConfig || {};
        console.log('Конфигурация:', config);

        // Инициализируем DOM элементы
        initializeDOMElements();

        // Инициализируем обработчики
        if (config.isStudent) {
            initStudentHandlers();
            initTestModal();
        }

        if (config.canAddSection) {
            initTeacherHandlers();
        }
    }

    // Инициализация DOM элементов
    function initializeDOMElements() {
        // Модальное окно теста
        const modalElement = document.getElementById('takeTestModal');
        if (modalElement) {
            takeTestModal = new bootstrap.Modal(modalElement);
            testModalTitle = document.getElementById('testModalTitle');
            testNameElement = document.getElementById('testName');
            testTimeElement = document.getElementById('testTime');
            maxAttemptsElement = document.getElementById('maxAttempts');
            testTimerElement = document.getElementById('testTimer');
            testQuestionsContainer = document.getElementById('testQuestionsContainer');
            prevQuestionBtn = document.getElementById('prevQuestionBtn');
            nextQuestionBtn = document.getElementById('nextQuestionBtn');
            finishTestBtn = document.getElementById('finishTestBtn');
        }
    }

    // ============================================
    // ДЛЯ СТУДЕНТОВ: Прохождение тестов
    // ============================================
    function initStudentHandlers() {
        // Обработчики кнопок прохождения теста
        document.querySelectorAll('.take-test-btn').forEach(btn => {
            btn.addEventListener('click', handleTakeTest);
        });
    }

    function initTestModal() {
        // Обработчики навигации теста
        if (prevQuestionBtn) prevQuestionBtn.onclick = handlePrevQuestion;
        if (nextQuestionBtn) nextQuestionBtn.onclick = handleNextQuestion;
        if (finishTestBtn) finishTestBtn.onclick = handleFinishTest;

        // Закрытие модального окна при нажатии ESC
        document.addEventListener('keydown', function (e) {
            if (e.key === 'Escape' && takeTestModal && takeTestModal._isShown) {
                if (confirm('Вы уверены, что хотите выйти из теста? Все несохраненные ответы будут потеряны.')) {
                    if (timerInterval) clearInterval(timerInterval);
                    takeTestModal.hide();
                }
            }
        });

        // Очистка при закрытии модального окна
        const modalElement = document.getElementById('takeTestModal');
        if (modalElement) {
            modalElement.addEventListener('hidden.bs.modal', function () {
                if (timerInterval) {
                    clearInterval(timerInterval);
                    timerInterval = null;
                }
                currentTest = null;
                currentQuestions = [];
                currentQuestionIndex = 0;
                userAnswers = {};
            });
        }
    }

    async function handleTakeTest() {
        const testId = this.getAttribute('data-test-id');
        const testTitle = this.getAttribute('data-test-title');
        const timeLimit = parseInt(this.getAttribute('data-time-limit'));
        const maxAttempts = parseInt(this.getAttribute('data-max-attempts'));

        console.log('🎯 Начало прохождения теста:', { testId, testTitle, timeLimit, maxAttempts });

        // Загружаем тест
        await startTest(testId, testTitle, timeLimit, maxAttempts);
    }

    // ФУНКЦИЯ НАЧАЛА ТЕСТА
    async function startTest(testId, testTitle, timeLimit, maxAttempts) {
        try {
            console.log('📥 Загрузка теста ID:', testId);

            // ПРОВЕРКА ДОСТУПНОСТИ ТЕСТА ПЕРЕД ЗАГРУЗКОЙ
            const checkResponse = await fetch(`/Test/CheckTestAvailability/${testId}`);
            const checkResult = await checkResponse.json();

            if (!checkResult.success) {
                alert('❌ Ошибка проверки доступности: ' + checkResult.message);
                return;
            }

            if (!checkResult.canTakeTest) {
                // Показываем результаты предыдущих попыток
                await showPreviousAttempts(testId);
                return;
            }

            // Загружаем данные теста
            const response = await fetch(`/Test/GetTest/${testId}`);
            const result = await response.json();

            if (!result.success) {
                alert('❌ Ошибка загрузки теста: ' + result.message);
                return;
            }

            currentTest = result.test;
            currentQuestions = JSON.parse(currentTest.questionsJson || '[]');
            currentQuestionIndex = 0;
            userAnswers = {};
            timeLeft = timeLimit * 60; // переводим в секунды
            testStartTime = new Date();

            console.log('✅ Тест загружен:', {
                title: currentTest.title,
                questionsCount: currentQuestions.length,
                timeLimit: timeLimit,
                attemptsLeft: checkResult.attemptsLeft
            });

            // Заполняем информацию о тесте
            testModalTitle.textContent = 'Прохождение теста';
            testNameElement.textContent = currentTest.title;
            testTimeElement.textContent = timeLimit;
            maxAttemptsElement.textContent = maxAttempts;

            // ОБНОВЛЯЕМ НОМЕР ПОПЫТКИ
            const attemptNumber = maxAttempts - checkResult.attemptsLeft + 1;
            document.getElementById('attemptNumber').textContent = attemptNumber;

            // Показываем модальное окно
            takeTestModal.show();

            // Загружаем первый вопрос
            loadQuestion(currentQuestionIndex);

            // Запускаем таймер
            startTimer();

        } catch (error) {
            console.error('❌ Ошибка загрузки теста:', error);
            alert('❌ Ошибка загрузки теста: ' + error.message);
        }
    }

    // НОВАЯ ФУНКЦИЯ: Показ предыдущих попыток
    async function showPreviousAttempts(testId) {
        try {
            const response = await fetch(`/Test/GetStudentResults/${testId}`);
            const result = await response.json();

            if (result.success && result.results.length > 0) {
                let attemptsHtml = `
                    <div class="previous-attempts p-4">
                        <h4>Ваши предыдущие попытки</h4>
                        <p class="text-muted">Вы использовали все доступные попытки</p>
                `;

                result.results.forEach((attempt, index) => {
                    attemptsHtml += `
                        <div class="attempt-result mb-3 p-3 border rounded ${attempt.isPassed ? 'border-success' : 'border-danger'}">
                            <div class="d-flex justify-content-between">
                                <div>
                                    <strong>Попытка ${attempt.attemptNumber}</strong><br/>
                                    <small>${attempt.completedAt}</small>
                                </div>
                                <div class="text-end">
                                    <span class="badge ${attempt.isPassed ? 'bg-success' : 'bg-danger'}">
                                        ${attempt.score}/${attempt.maxScore} баллов (${attempt.percentage}%)
                                    </span><br/>
                                    <small>Время: ${Math.floor(attempt.timeSpent / 60)}:${(attempt.timeSpent % 60).toString().padStart(2, '0')}</small>
                                </div>
                            </div>
                        </div>
                    `;
                });

                attemptsHtml += '</div>';

                // Показываем в модальном окне
                testModalTitle.textContent = 'Результаты теста';
                testQuestionsContainer.innerHTML = attemptsHtml;

                // Обновляем кнопки
                prevQuestionBtn.style.display = 'none';
                nextQuestionBtn.style.display = 'none';
                finishTestBtn.style.display = 'none';

                // Показываем модальное окно
                takeTestModal.show();

            } else {
                alert('❌ Вы использовали все доступные попытки. Обратитесь к преподавателю.');
            }
        } catch (error) {
            console.error('❌ Ошибка загрузки предыдущих попыток:', error);
            alert('❌ Ошибка загрузки результатов');
        }
    }

    // ФУНКЦИЯ ЗАГРУЗКИ ВОПРОСА
    function loadQuestion(index) {
        if (index < 0 || index >= currentQuestions.length) {
            console.error('❌ Неверный индекс вопроса:', index);
            return;
        }

        const question = currentQuestions[index];
        console.log(`📝 Загрузка вопроса ${index + 1}/${currentQuestions.length}:`, question.text.substring(0, 50));

        // Создаем HTML для вопроса
        let answersHtml = '';

        if (question.questionType === 'single') {
            // Один правильный ответ (radio buttons)
            question.answers.forEach((answer, answerIndex) => {
                const isSelected = userAnswers[question.text] === answer.text;
                answersHtml += `
                    <div class="answer-item ${isSelected ? 'selected' : ''}" 
                         onclick="TestModule.selectSingleAnswer('${question.text}', ${answerIndex})">
                        <input type="radio" 
                               class="answer-checkbox" 
                               name="question_${index}" 
                               value="${answerIndex}"
                               ${isSelected ? 'checked' : ''}>
                        ${answer.text}
                    </div>
                `;
            });
        } else if (question.questionType === 'multiple') {
            // Несколько правильных ответов (checkboxes)
            question.answers.forEach((answer, answerIndex) => {
                const isSelected = (userAnswers[question.text] || []).includes(answer.text);
                answersHtml += `
                    <div class="answer-item ${isSelected ? 'selected' : ''}" 
                         onclick="TestModule.toggleMultipleAnswer('${question.text}', ${answerIndex})">
                        <input type="checkbox" 
                               class="answer-checkbox" 
                               name="question_${index}_${answerIndex}"
                               ${isSelected ? 'checked' : ''}>
                        ${answer.text}
                    </div>
                `;
            });
        }

        // Обновляем контейнер
        testQuestionsContainer.innerHTML = `
            <div class="question-container active">
                <div class="position-relative">
                    <span class="question-counter">Вопрос ${index + 1} из ${currentQuestions.length}</span>
                    <div class="question-text">
                        <strong>${index + 1}.</strong> ${question.text}
                    </div>
                </div>
                <div class="answers-container mt-4">
                    ${answersHtml}
                </div>
            </div>
        `;

        // Обновляем состояние кнопок
        if (prevQuestionBtn) prevQuestionBtn.style.display = index > 0 ? 'inline-block' : 'none';
        if (nextQuestionBtn) nextQuestionBtn.style.display = index < currentQuestions.length - 1 ? 'inline-block' : 'none';
        if (finishTestBtn) finishTestBtn.style.display = index === currentQuestions.length - 1 ? 'inline-block' : 'none';
    }

    // ФУНКЦИЯ ВЫБОРА ОДНОГО ОТВЕТА
    function selectSingleAnswer(questionText, answerIndex) {
        const question = currentQuestions.find(q => q.text === questionText);
        if (!question) return;

        userAnswers[questionText] = question.answers[answerIndex].text;
        console.log(`✅ Выбран ответ: ${questionText} -> ${userAnswers[questionText]}`);

        // Перезагружаем вопрос для обновления выделения
        loadQuestion(currentQuestionIndex);
    }

    // ФУНКЦИЯ ВЫБОРА НЕСКОЛЬКИХ ОТВЕТОВ
    function toggleMultipleAnswer(questionText, answerIndex) {
        const question = currentQuestions.find(q => q.text === questionText);
        if (!question) return;

        const selectedAnswers = userAnswers[questionText] || [];
        const answerText = question.answers[answerIndex].text;

        if (selectedAnswers.includes(answerText)) {
            // Удаляем из выбранных
            userAnswers[questionText] = selectedAnswers.filter(a => a !== answerText);
        } else {
            // Добавляем в выбранные
            userAnswers[questionText] = [...selectedAnswers, answerText];
        }

        console.log(`✅ Множественный выбор: ${questionText} ->`, userAnswers[questionText]);

        // Перезагружаем вопрос для обновления выделения
        loadQuestion(currentQuestionIndex);
    }

    function handlePrevQuestion() {
        if (currentQuestionIndex > 0) {
            currentQuestionIndex--;
            loadQuestion(currentQuestionIndex);
        }
    }

    function handleNextQuestion() {
        if (currentQuestionIndex < currentQuestions.length - 1) {
            currentQuestionIndex++;
            loadQuestion(currentQuestionIndex);
        }
    }

    // ФУНКЦИЯ ЗАПУСКА ТАЙМЕРА
    function startTimer() {
        updateTimerDisplay();

        timerInterval = setInterval(function () {
            timeLeft--;
            updateTimerDisplay();

            // Предупреждение за 5 минут
            if (timeLeft === 5 * 60) {
                testTimerElement.classList.add('timer-warning');
                alert('⏰ Внимание! До конца теста осталось 5 минут!');
            }

            // Время вышло
            if (timeLeft <= 0) {
                clearInterval(timerInterval);
                testTimerElement.textContent = '00:00';
                alert('⏰ Время вышло! Тест будет завершен автоматически.');
                handleFinishTest();
            }
        }, 1000);
    }

    // ФУНКЦИЯ ОБНОВЛЕНИЯ ТАЙМЕРА
    function updateTimerDisplay() {
        const minutes = Math.floor(timeLeft / 60);
        const seconds = timeLeft % 60;
        testTimerElement.textContent =
            `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
    }

    async function handleFinishTest() {
        if (timerInterval) {
            clearInterval(timerInterval);
        }

        // Проверяем, все ли вопросы отвечены
        const unansweredQuestions = currentQuestions.filter(q => {
            if (q.questionType === 'single') {
                return !userAnswers[q.text];
            } else {
                return !userAnswers[q.text] || userAnswers[q.text].length === 0;
            }
        });

        if (unansweredQuestions.length > 0) {
            const confirmFinish = confirm(`Вы ответили не на все вопросы (${unansweredQuestions.length} без ответа).\nВы уверены, что хотите завершить тест?`);
            if (!confirmFinish) {
                startTimer(); // Возобновляем таймер
                return;
            }
        }

        console.log('🏁 Завершение теста...');
        console.log('Ответы пользователя:', userAnswers);

        // Подсчитываем результаты
        const results = calculateResults();
        console.log('Результаты:', results);

        // Показываем результаты
        showResults(results);

        // Отправляем результаты на сервер
        await saveTestResults(results);
    }

    // ФУНКЦИЯ ПОДСЧЕТА РЕЗУЛЬТАТОВ
    function calculateResults() {
        let totalPoints = 0;
        let maxPoints = 0;
        let correctAnswers = 0;

        const questionResults = currentQuestions.map(question => {
            maxPoints += question.points;

            const userAnswer = userAnswers[question.text];
            let isCorrect = false;
            let pointsEarned = 0;

            if (question.questionType === 'single') {
                // Для одного правильного ответа
                const correctAnswer = question.answers.find(a => a.isCorrect);
                isCorrect = userAnswer === correctAnswer?.text;
                pointsEarned = isCorrect ? question.points : 0;

            } else if (question.questionType === 'multiple') {
                // Для нескольких правильных ответов
                const correctAnswers = question.answers.filter(a => a.isCorrect).map(a => a.text);
                const userAnswersList = Array.isArray(userAnswer) ? userAnswer : [];

                // Проверяем, что все правильные ответы выбраны и нет лишних
                const allCorrectSelected = correctAnswers.every(ca => userAnswersList.includes(ca));
                const noExtraAnswers = userAnswersList.every(ua => correctAnswers.includes(ua));
                isCorrect = allCorrectSelected && noExtraAnswers;

                // Можно сделать частичные баллы, но пока все или ничего
                pointsEarned = isCorrect ? question.points : 0;
            }

            if (isCorrect) {
                totalPoints += pointsEarned;
                correctAnswers++;
            }

            return {
                question: question.text,
                userAnswer: userAnswer,
                correctAnswer: question.questionType === 'single'
                    ? question.answers.find(a => a.isCorrect)?.text
                    : question.answers.filter(a => a.isCorrect).map(a => a.text),
                isCorrect: isCorrect,
                points: question.points,
                pointsEarned: pointsEarned,
                questionType: question.questionType
            };
        });

        const percentage = maxPoints > 0 ? Math.round((totalPoints / maxPoints) * 100) : 0;

        return {
            testId: currentTest.testID,
            testTitle: currentTest.title,
            totalQuestions: currentQuestions.length,
            correctAnswers: correctAnswers,
            totalPoints: totalPoints,
            maxPoints: maxPoints,
            percentage: percentage,
            timeSpent: Math.floor((new Date() - testStartTime) / 1000), // в секундах
            questionResults: questionResults,
            passed: percentage >= 60 // Прошел ли тест (60% и выше)
        };
    }

    // ФУНКЦИЯ ПОКАЗА РЕЗУЛЬТАТОВ
    function showResults(results) {
        // Получаем информацию о доступных попытках
        fetch(`/Test/CheckTestAvailability/${results.testId}`)
            .then(response => response.json())
            .then(checkResult => {
                let additionalInfo = '';

                if (checkResult.success) {
                    if (checkResult.nextAttemptAvailable && !results.passed) {
                        additionalInfo = `
                            <div class="alert alert-info mt-3">
                                <h6>⚠️ Вы можете попробовать еще раз!</h6>
                                <p>У вас осталось ${checkResult.attemptsLeft} попыток из ${checkResult.maxAttempts}</p>
                                <button class="btn btn-sm btn-outline-primary mt-2" onclick="location.reload()">
                                    <i class="fas fa-redo"></i> Попробовать снова
                                </button>
                            </div>
                        `;
                    } else if (!checkResult.nextAttemptAvailable && !results.passed) {
                        additionalInfo = `
                            <div class="alert alert-warning mt-3">
                                <h6>⛔ Вы использовали все попытки</h6>
                                <p>Максимальное количество попыток (${checkResult.maxAttempts}) достигнуто</p>
                                <p class="mb-0">Лучший результат: ${checkResult.bestPercentage}%</p>
                            </div>
                        `;
                    }
                }

                const resultsHtml = `
                    <div class="results-container text-center p-4">
                        <h4 class="mb-4">Результаты теста</h4>
                        
                        <div class="result-card mb-4 p-4 border rounded">
                            <h5 class="${results.passed ? 'text-success' : 'text-danger'}">
                                ${results.passed ? '✅ ТЕСТ ПРОЙДЕН' : '❌ ТЕСТ НЕ ПРОЙДЕН'}
                            </h5>
                            
                            <div class="row mt-3">
                                <div class="col-md-6">
                                    <p><strong>Набрано баллов:</strong> ${results.totalPoints} из ${results.maxPoints}</p>
                                    <p><strong>Процент выполнения:</strong> ${results.percentage}%</p>
                                </div>
                                <div class="col-md-6">
                                    <p><strong>Правильных ответов:</strong> ${results.correctAnswers} из ${results.totalQuestions}</p>
                                    <p><strong>Затраченное время:</strong> ${Math.floor(results.timeSpent / 60)} мин ${(results.timeSpent % 60).toString().padStart(2, '0')} сек</p>
                                </div>
                            </div>
                            
                            <div class="progress mt-3" style="height: 20px;">
                                <div class="progress-bar ${results.passed ? 'bg-success' : 'bg-danger'}" 
                                     role="progressbar" 
                                     style="width: ${results.percentage}%"
                                     aria-valuenow="${results.percentage}" 
                                     aria-valuemin="0" 
                                     aria-valuemax="100">
                                    ${results.percentage}%
                                </div>
                            </div>
                        </div>
                        
                        ${additionalInfo}
                        
                        <h5 class="mt-4 mb-3">Детализация по вопросам:</h5>
                        <div class="questions-results" style="max-height: 300px; overflow-y: auto;">
                            ${results.questionResults.map((qResult, index) => `
                                <div class="question-result mb-3 p-3 border rounded ${qResult.isCorrect ? 'bg-light-success' : 'bg-light-danger'}">
                                    <div class="d-flex justify-content-between align-items-start">
                                        <div class="flex-grow-1">
                                            <p class="mb-1"><strong>${index + 1}. ${qResult.question}</strong></p>
                                            <p class="mb-1 text-muted">
                                                <small>Ваш ответ: ${Array.isArray(qResult.userAnswer) ? qResult.userAnswer.join(', ') : qResult.userAnswer || 'Нет ответа'}</small>
                                            </p>
                                            <p class="mb-1 text-muted">
                                                <small>Правильный ответ: ${Array.isArray(qResult.correctAnswer) ? qResult.correctAnswer.join(', ') : qResult.correctAnswer}</small>
                                            </p>
                                        </div>
                                        <div class="text-end">
                                            <span class="badge ${qResult.isCorrect ? 'bg-success' : 'bg-danger'}">
                                                ${qResult.isCorrect ? '✓' : '✗'} ${qResult.pointsEarned}/${qResult.points} баллов
                                            </span>
                                        </div>
                                    </div>
                                </div>
                            `).join('')}
                        </div>
                        
                        <div class="mt-4">
                            <button class="btn btn-primary me-2" onclick="location.reload()">
                                <i class="fas fa-redo"></i> Вернуться к тестам
                            </button>
                            <button class="btn btn-outline-secondary" onclick="TestModule.closeModal()">
                                Закрыть
                            </button>
                        </div>
                    </div>
                `;

                testQuestionsContainer.innerHTML = resultsHtml;

                // Обновляем кнопки
                if (prevQuestionBtn) prevQuestionBtn.style.display = 'none';
                if (nextQuestionBtn) nextQuestionBtn.style.display = 'none';
                if (finishTestBtn) finishTestBtn.style.display = 'none';
            })
            .catch(error => {
                console.error('Ошибка при проверке доступности попыток:', error);
                showBasicResults(results);
            });
    }

    // ФУНКЦИЯ ПОКАЗА БАЗОВЫХ РЕЗУЛЬТАТОВ
    function showBasicResults(results) {
        const resultsHtml = `
            <div class="results-container text-center p-4">
                <h4 class="mb-4">Результаты теста</h4>
                
                <div class="result-card mb-4 p-4 border rounded">
                    <h5 class="${results.passed ? 'text-success' : 'text-danger'}">
                        ${results.passed ? '✅ ТЕСТ ПРОЙДЕН' : '❌ ТЕСТ НЕ ПРОЙДЕН'}
                    </h5>
                    
                    <div class="row mt-3">
                        <div class="col-md-6">
                            <p><strong>Набрано баллов:</strong> ${results.totalPoints} из ${results.maxPoints}</p>
                            <p><strong>Процент выполнения:</strong> ${results.percentage}%</p>
                        </div>
                        <div class="col-md-6">
                            <p><strong>Правильных ответов:</strong> ${results.correctAnswers} из ${results.totalQuestions}</p>
                            <p><strong>Затраченное время:</strong> ${Math.floor(results.timeSpent / 60)} мин ${(results.timeSpent % 60).toString().padStart(2, '0')} сек</p>
                        </div>
                    </div>
                    
                    <div class="progress mt-3" style="height: 20px;">
                        <div class="progress-bar ${results.passed ? 'bg-success' : 'bg-danger'}" 
                             role="progressbar" 
                             style="width: ${results.percentage}%"
                             aria-valuenow="${results.percentage}" 
                             aria-valuemin="0" 
                             aria-valuemax="100">
                            ${results.percentage}%
                        </div>
                    </div>
                </div>
                
                <h5 class="mt-4 mb-3">Детализация по вопросам:</h5>
                <div class="questions-results" style="max-height: 300px; overflow-y: auto;">
                    ${results.questionResults.map((qResult, index) => `
                        <div class="question-result mb-3 p-3 border rounded ${qResult.isCorrect ? 'bg-light-success' : 'bg-light-danger'}">
                            <div class="d-flex justify-content-between align-items-start">
                                <div class="flex-grow-1">
                                    <p class="mb-1"><strong>${index + 1}. ${qResult.question}</strong></p>
                                    <p class="mb-1 text-muted">
                                        <small>Ваш ответ: ${Array.isArray(qResult.userAnswer) ? qResult.userAnswer.join(', ') : qResult.userAnswer || 'Нет ответа'}</small>
                                    </p>
                                    <p class="mb-1 text-muted">
                                        <small>Правильный ответ: ${Array.isArray(qResult.correctAnswer) ? qResult.correctAnswer.join(', ') : qResult.correctAnswer}</small>
                                    </p>
                                </div>
                                <div class="text-end">
                                    <span class="badge ${qResult.isCorrect ? 'bg-success' : 'bg-danger'}">
                                        ${qResult.isCorrect ? '✓' : '✗'} ${qResult.pointsEarned}/${qResult.points} баллов
                                    </span>
                                </div>
                            </div>
                        </div>
                    `).join('')}
                </div>
                
                <div class="mt-4">
                    <button class="btn btn-primary me-2" onclick="location.reload()">
                        <i class="fas fa-redo"></i> Вернуться к тестам
                    </button>
                    <button class="btn btn-outline-secondary" onclick="TestModule.closeModal()">
                        Закрыть
                    </button>
                </div>
            </div>
        `;

        testQuestionsContainer.innerHTML = resultsHtml;

        // Обновляем кнопки
        if (prevQuestionBtn) prevQuestionBtn.style.display = 'none';
        if (nextQuestionBtn) nextQuestionBtn.style.display = 'none';
        if (finishTestBtn) finishTestBtn.style.display = 'none';
    }

    // ФУНКЦИЯ СОХРАНЕНИЯ РЕЗУЛЬТАТОВ
    async function saveTestResults(results) {
        try {
            console.log('💾 Сохранение результатов теста...');

            // Проверяем доступность перед сохранением
            const checkResponse = await fetch(`/Test/CheckTestAvailability/${results.testId}`);
            const checkResult = await checkResponse.json();

            if (!checkResult.success || !checkResult.canTakeTest) {
                alert(`❌ Невозможно сохранить результаты: ${checkResult.message || 'Достигнут лимит попыток'}`);
                return;
            }

            // Сохраняем результаты
            const response = await fetch('/Test/SaveResults', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    TestId: results.testId,
                    Score: results.totalPoints,
                    MaxScore: results.maxPoints,
                    Percentage: results.percentage,
                    TimeSpent: results.timeSpent,
                    UserAnswers: userAnswers,
                    Results: results
                })
            });

            const result = await response.json();

            if (result.success) {
                console.log('✅ Результаты сохранены! Попытка:', result.attemptNumber);
            } else {
                console.warn('⚠️ Не удалось сохранить результаты:', result.message);
                alert('⚠️ ' + result.message);
            }
        } catch (error) {
            console.error('❌ Ошибка сохранения результатов:', error);
        }
    }

    // ============================================
    // ДЛЯ ПРЕПОДАВАТЕЛЕЙ: Управление тестами
    // ============================================
    function initTeacherHandlers() {
        // Обработчики для кнопок удаления тестов
        document.querySelectorAll('.delete-test-btn').forEach(btn => {
            btn.addEventListener('click', handleDeleteTest);
        });

        // Обработчики для кнопок редактирования тестов
        document.querySelectorAll('.edit-test-btn').forEach(btn => {
            btn.addEventListener('click', handleEditTest);
        });
    }

    async function handleDeleteTest() {
        const testId = this.getAttribute('data-test-id');
        const confirmed = confirm('Удалить этот тест?');

        if (confirmed) {
            try {
                const response = await fetch('/Test/DeleteTest', {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                    },
                    body: JSON.stringify({
                        TestId: parseInt(testId)
                    })
                });

                const result = await response.json();
                if (result.success) {
                    alert('✅ Тест удален');
                    location.reload();
                } else {
                    alert('❌ ' + result.message);
                }
            } catch (error) {
                console.error('Ошибка при удалении:', error);
                alert('❌ Ошибка при удалении теста');
            }
        }
    }

    function handleEditTest() {
        const testId = this.getAttribute('data-test-id');
        alert('Редактирование теста будет реализовано позже');
    }

    // Вспомогательные методы
    function closeModal() {
        if (takeTestModal) {
            takeTestModal.hide();
        }
    }

    // Публичные методы
    return {
        init: init,
        selectSingleAnswer: selectSingleAnswer,
        toggleMultipleAnswer: toggleMultipleAnswer,
        closeModal: closeModal,
        // Экспортируем для отладки
        getState: () => ({
            currentTest,
            currentQuestions,
            currentQuestionIndex,
            userAnswers,
            timeLeft
        })
    };
})();

// Инициализация при загрузке страницы
document.addEventListener('DOMContentLoaded', function () {
    TestModule.init();
});

// Экспорт для глобального использования
window.TestModule = TestModule;