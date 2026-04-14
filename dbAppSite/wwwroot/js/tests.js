// tests.js - Управление тестами

console.log('📚 tests.js загружен');

// Главный модуль для управления тестами
window.testsModule = {
    // Переменные состояния
    currentSectionId: null,
    currentSectionName: "",
    testModal: null,

    // Инициализация страницы
    initializePage: function () {
        console.log('🚀 Инициализация страницы тестов');

        // Инициализируем модальное окно
        this.testModal = new bootstrap.Modal(document.getElementById("testModal"));

        // Назначаем обработчики
        this.setupEventListeners();

        // Загружаем курсы
        this.loadCourses();

        console.log('✅ Страница тестов инициализирована');
    },

    // Настройка обработчиков событий
    setupEventListeners: function () {
        console.log('🎯 Настройка обработчиков событий');

        // Кнопка сохранения теста
        const saveTestBtn = document.getElementById("saveTestBtn");
        if (saveTestBtn) {
            saveTestBtn.addEventListener('click', () => this.saveTest());
        }

        // Поиск по курсам
        const searchCourse = document.getElementById("searchCourse");
        if (searchCourse) {
            searchCourse.addEventListener('input', () => this.filterCourses());
        }

        // Обработка Enter в форме
        document.addEventListener('keypress', (e) => {
            if (e.key === 'Enter' && document.getElementById("testModal").classList.contains('show')) {
                this.saveTest();
            }
        });
    },

    // ===============================
    // ЗАГРУЗКА КУРСОВ
    // ===============================
    loadCourses: async function () {
        try {
            console.log('📥 Загрузка курсов...');

            const courseList = document.getElementById("courseList");
            if (!courseList) return;

            const resp = await fetch('/Test/GetCourses');
            const courses = await resp.json();

            courseList.innerHTML = "";

            if (courses && courses.length > 0) {
                courses.forEach(c => {
                    const el = document.createElement("button");
                    el.className = "course-item";
                    el.textContent = c.name;
                    el.dataset.id = c.courseID;
                    el.addEventListener('click', () => this.loadSections(c.courseID, c.name));
                    courseList.appendChild(el);
                });

                console.log(`✅ Загружено ${courses.length} курсов`);
            } else {
                courseList.innerHTML = "<p>Курсы не найдены</p>";
                console.log('ℹ️ Курсы не найдены');
            }
        } catch (error) {
            console.error("❌ Ошибка загрузки курсов:", error);
            document.getElementById("courseList").innerHTML =
                "<p class='text-danger'>Ошибка загрузки курсов</p>";
        }
    },

    // ===============================
    // ЗАГРУЗКА РАЗДЕЛОВ
    // ===============================
    loadSections: async function (courseId, courseName) {
        try {
            console.log(`📥 Загрузка разделов курса ${courseId}: ${courseName}`);

            const contentTitle = document.getElementById("contentTitle");
            const contentArea = document.getElementById("contentArea");

            if (!contentTitle || !contentArea) return;

            contentTitle.textContent = "Разделы предмета: " + courseName;
            contentArea.innerHTML = `
                <div class="text-center p-4">
                    <div class="spinner-border text-primary"></div>
                    <p class="mt-2">Загружаем разделы...</p>
                </div>
            `;

            const resp = await fetch(`/Test/GetSections?courseId=${courseId}`);
            const html = await resp.text();

            contentArea.innerHTML = html;

            // Назначаем обработчики кнопкам разделов
            document.querySelectorAll(".section-item").forEach(btn => {
                btn.addEventListener('click', () => {
                    this.currentSectionId = btn.dataset.id;
                    this.currentSectionName = btn.textContent.split('(')[0].trim();
                    this.loadTests(this.currentSectionId, this.currentSectionName);
                });
            });

            console.log(`✅ Разделы загружены для курса ${courseId}`);
        } catch (error) {
            console.error("❌ Ошибка загрузки разделов:", error);
            document.getElementById("contentArea").innerHTML =
                "<p class='text-danger'>Ошибка загрузки разделов</p>";
        }
    },

    // ===============================
    // ЗАГРУЗКА ТЕСТОВ
    // ===============================
    loadTests: async function (sectionId, sectionName) {
        try {
            console.log(`📥 Загрузка тестов раздела ${sectionId}: ${sectionName}`);

            const contentTitle = document.getElementById("contentTitle");
            const contentArea = document.getElementById("contentArea");

            if (!contentTitle || !contentArea) return;

            contentTitle.textContent = "Тесты раздела: " + sectionName;
            contentArea.innerHTML = `
                <div class="text-center p-4">
                    <div class="spinner-border text-primary"></div>
                    <p class="mt-2">Загружаем тесты...</p>
                </div>
            `;

            const resp = await fetch(`/Test/GetTests?sectionId=${sectionId}`);
            const html = await resp.text();

            contentArea.innerHTML = html;

            // Кнопка добавления теста
            const createTestBtn = document.getElementById("createTestBtn");
            if (createTestBtn) {
                createTestBtn.addEventListener('click', () => this.showTestModal());
            }

            // Обработчики для кнопок редактирования и удаления
            this.setupTestButtons();

            console.log(`✅ Тесты загружены для раздела ${sectionId}`);
        } catch (error) {
            console.error("❌ Ошибка загрузки тестов:", error);
            document.getElementById("contentArea").innerHTML =
                "<p class='text-danger'>Ошибка загрузки тестов</p>";
        }
    },

    // ===============================
    // НАСТРОЙКА КНОПОК ТЕСТОВ
    // ===============================
    setupTestButtons: function () {
        // Кнопки редактирования
        document.querySelectorAll(".edit-test-btn").forEach(btn => {
            btn.addEventListener('click', async (e) => {
                e.stopPropagation();
                const testId = btn.dataset.id;
                await this.editTest(testId);
            });
        });

        // Кнопки удаления
        document.querySelectorAll(".delete-test-btn").forEach(btn => {
            btn.addEventListener('click', async (e) => {
                e.stopPropagation();
                const testId = btn.dataset.id;
                if (confirm("Удалить тест?")) {
                    await this.deleteTest(testId);
                }
            });
        });
    },

    // ===============================
    // ПОКАЗ МОДАЛЬНОГО ОКНА
    // ===============================
    showTestModal: function () {
        if (!this.currentSectionId) {
            alert("❌ Сначала выберите раздел!");
            return;
        }

        // Очищаем форму
        document.getElementById("tTitle").value = "";
        document.getElementById("tDesc").value = "";
        document.getElementById("tTime").value = "60";
        document.getElementById("tAttempts").value = "3";
        document.getElementById("tFile").value = "";

        this.testModal.show();
        console.log('📋 Открыто модальное окно создания теста');
    },

    // ===============================
    // СОХРАНЕНИЕ ТЕСТА
    // ===============================
    saveTest: async function () {
        if (!this.currentSectionId) {
            alert("❌ Ошибка: сначала выберите раздел!");
            return;
        }

        const tTitle = document.getElementById("tTitle");
        const tDesc = document.getElementById("tDesc");
        const tTime = document.getElementById("tTime");
        const tAttempts = document.getElementById("tAttempts");
        const tFile = document.getElementById("tFile");
        const saveTestBtn = document.getElementById("saveTestBtn");

        // Валидация
        if (!tTitle.value.trim()) {
            alert("Введите название теста");
            tTitle.focus();
            return;
        }

        const timeLimit = parseInt(tTime.value);
        if (!timeLimit || timeLimit <= 0 || timeLimit > 300) {
            alert("Введите корректное время (от 1 до 300 минут)");
            tTime.focus();
            return;
        }

        const maxAttempts = parseInt(tAttempts.value);
        if (!maxAttempts || maxAttempts <= 0 || maxAttempts > 10) {
            alert("Введите корректное количество попыток (от 1 до 10)");
            tAttempts.focus();
            return;
        }

        // Обработка JSON файла
        let questionsJson = "[]";
        if (tFile.files.length > 0) {
            try {
                questionsJson = await tFile.files[0].text();
                // Проверяем валидность JSON
                JSON.parse(questionsJson);
            } catch (error) {
                alert("❌ Ошибка в JSON файле: " + error.message);
                return;
            }
        }

        const data = {
            SectionID: parseInt(this.currentSectionId),
            Title: tTitle.value.trim(),
            Description: tDesc.value.trim(),
            TimeLimit: timeLimit,
            MaxAttempts: maxAttempts,
            QuestionsJson: questionsJson
        };

        try {
            // Показываем индикатор загрузки
            saveTestBtn.disabled = true;
            saveTestBtn.textContent = "Сохранение...";

            console.log('💾 Сохранение теста:', data);

            const resp = await fetch('/Test/AddTest', {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(data)
            });

            const result = await resp.json();

            if (result.success) {
                console.log('✅ Тест сохранен! ID:', result.testId);
                alert("✅ Тест успешно создан!");

                this.testModal.hide();

                // Перезагружаем список тестов
                await this.loadTests(this.currentSectionId, this.currentSectionName);
            } else {
                console.error('❌ Ошибка сохранения:', result);
                alert("❌ Ошибка: " + result.message);
            }
        } catch (error) {
            console.error("🚨 Ошибка сети:", error);
            alert("❌ Ошибка сети: " + error.message);
        } finally {
            // Восстанавливаем кнопку
            saveTestBtn.disabled = false;
            saveTestBtn.textContent = "Сохранить";
        }
    },

    // ===============================
    // РЕДАКТИРОВАНИЕ ТЕСТА
    // ===============================
    editTest: async function (testId) {
        try {
            console.log(`✏️ Редактирование теста ${testId}`);

            // Загружаем информацию о тесте
            const resp = await fetch(`/Test/GetTest/${testId}`);
            const result = await resp.json();

            if (!result.success) {
                alert("❌ " + result.message);
                return;
            }

            const test = result.test;

            // Запрашиваем новые данные у пользователя
            const newTitle = prompt("Название теста:", test.title)?.trim();
            if (!newTitle) return;

            const newDesc = prompt("Описание:", test.description)?.trim();
            const newTime = prompt("Время (мин):", test.timeLimit.toString());
            const newAttempts = prompt("Попытки:", test.maxAttempts.toString());

            if (!newTime || !newAttempts) return;

            const updateData = {
                TestId: parseInt(testId),
                Title: newTitle,
                Description: newDesc || "",
                TimeLimit: parseInt(newTime),
                MaxAttempts: parseInt(newAttempts),
                QuestionsJson: test.questionsJson || "[]"
            };

            const updateResp = await fetch('/Test/UpdateTest', {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(updateData)
            });

            const updateResult = await updateResp.json();

            if (updateResult.success) {
                console.log('✅ Тест обновлен!');
                alert("✅ Тест обновлен!");

                // Перезагружаем список тестов
                if (this.currentSectionId) {
                    await this.loadTests(this.currentSectionId, this.currentSectionName);
                }
            } else {
                alert("❌ " + updateResult.message);
            }
        } catch (error) {
            console.error("❌ Ошибка редактирования:", error);
            alert("❌ Ошибка: " + error.message);
        }
    },

    // ===============================
    // УДАЛЕНИЕ ТЕСТА
    // ===============================
    deleteTest: async function (testId) {
        if (!confirm("❓ Удалить тест? Это действие нельзя отменить.")) {
            return;
        }

        try {
            console.log(`🗑️ Удаление теста ${testId}`);

            const resp = await fetch('/Test/DeleteTest', {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ TestId: parseInt(testId) })
            });

            const result = await resp.json();

            if (result.success) {
                console.log('✅ Тест удален!');
                alert("✅ Тест удален!");

                // Перезагружаем список тестов
                if (this.currentSectionId) {
                    await this.loadTests(this.currentSectionId, this.currentSectionName);
                }
            } else {
                alert("❌ " + result.message);
            }
        } catch (error) {
            console.error("❌ Ошибка удаления:", error);
            alert("❌ Ошибка: " + error.message);
        }
    },

    // ===============================
    // ФИЛЬТРАЦИЯ КУРСОВ
    // ===============================
    filterCourses: function () {
        const searchInput = document.getElementById("searchCourse");
        if (!searchInput) return;

        const query = searchInput.value.toLowerCase();
        document.querySelectorAll(".course-item").forEach(el => {
            el.style.display = el.textContent.toLowerCase().includes(query) ? "block" : "none";
        });
    },

    // ===============================
    // ФУНКЦИИ ДЛЯ ОТЛАДКИ
    // ===============================
    debug: {
        // Перезагрузить все обработчики
        reloadHandlers: function () {
            console.log('🔄 Перезагрузка обработчиков...');
            testsModule.setupEventListeners();
            testsModule.setupTestButtons();
        },

        // Тест добавления теста
        testAddTest: async function (sectionId = 1) {
            console.log('🧪 Тест добавления теста...');

            const testData = {
                SectionID: sectionId,
                Title: "Тестовый тест " + new Date().toLocaleTimeString(),
                Description: "Описание тестового теста",
                TimeLimit: 60,
                MaxAttempts: 3,
                QuestionsJson: "[]"
            };

            try {
                const resp = await fetch('/Test/AddTest', {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify(testData)
                });

                const result = await resp.json();
                console.log('Результат:', result);

                if (result.success) {
                    alert('✅ Тест добавлен! ID: ' + result.testId);
                } else {
                    alert('❌ Ошибка: ' + result.message);
                }

                return result;
            } catch (error) {
                console.error('Ошибка:', error);
                return { success: false, message: error.message };
            }
        },

        // Проверить все маршруты
        checkRoutes: async function () {
            console.log('🔍 Проверка маршрутов...');

            const routes = [
                '/Test/GetCourses',
                '/Test/GetSections?courseId=2',
                '/Test/GetTests?sectionId=1'
            ];

            for (let route of routes) {
                try {
                    const resp = await fetch(route);
                    console.log(`${resp.status} - ${route}`);
                } catch (e) {
                    console.log(`❌ ${route} - ${e.message}`);
                }
            }
        }
    }
};

// Автоматическая инициализация при загрузке страницы
document.addEventListener('DOMContentLoaded', function () {
    // Проверяем, что мы на странице тестов
    if (document.getElementById('courseList') && document.getElementById('contentArea')) {
        window.testsModule.initializePage();
    }
});

// Экспорт для отладки в консоли
window.debugTests = window.testsModule.debug;

console.log('✅ tests.js готов к использованию');

// ===============================
// ОБРАБОТКА КНОПКИ "ПРОЙТИ ТЕСТ"
// ===============================

// Функция для проверки доступности теста перед переходом
function checkTestAvailability(testId) {
    return new Promise((resolve, reject) => {
        console.log('🔍 Проверка доступности теста', testId);

        fetch(`/Test/CheckTestAvailability/${testId}`)
            .then(response => {
                if (!response.ok) {
                    throw new Error(`HTTP error! status: ${response.status}`);
                }
                return response.json();
            })
            .then(result => {
                console.log('✅ Результат проверки доступности:', result);

                if (result.success && result.canTakeTest) {
                    resolve({
                        available: true,
                        attemptsLeft: result.attemptsLeft,
                        timeLimit: result.timeLimit,
                        testTitle: result.testTitle
                    });
                } else {
                    // Теперь данные будут корректными
                    resolve({
                        available: false,
                        message: result.message || 'Тест недоступен',
                        attemptsCount: result.attemptsCount || 0,
                        maxAttempts: result.maxAttempts || 0,
                        testTitle: result.testTitle || 'Тест'
                    });
                }
            })
            .catch(error => {
                console.error('❌ Ошибка проверки доступности:', error);
                // Временно разрешаем для тестирования
                resolve({
                    available: true,
                    attemptsLeft: 3,
                    timeLimit: 60,
                    testTitle: 'Тест (ошибка проверки)'
                });
            });
    });
}

// Показ информации о недоступности теста
function showTestUnavailableModal(testInfo) {
    console.log('Показ модального окна недоступности:', testInfo);

    const attemptsCount = testInfo.attemptsCount || 0;
    const maxAttempts = testInfo.maxAttempts || 0;
    const testTitle = testInfo.testTitle || 'Тест';
    const message = testInfo.message || 'Тест недоступен';

    const modalHtml = `
        <div class="modal fade" id="unavailableTestModal" tabindex="-1">
            <div class="modal-dialog">
                <div class="modal-content">
                    <div class="modal-header bg-warning">
                        <h5 class="modal-title">Тест недоступен</h5>
                        <button type="button" class="btn-close" data-bs-dismiss="modal"></button>
                    </div>
                    <div class="modal-body">
                        <p><strong>${testTitle}</strong></p>
                        <p>${message}</p>
                        <div class="alert alert-info">
                            <p><strong>Использовано попыток:</strong> ${attemptsCount} из ${maxAttempts}</p>
                            <p>Достигнут лимит доступных попыток.</p>
                        </div>
                        <p class="mb-0">Обратитесь к преподавателю, если вам нужно больше попыток.</p>
                    </div>
                    <div class="modal-footer">
                        <button type="button" class="btn btn-secondary" data-bs-dismiss="modal">Закрыть</button>
                        <a href="/Test/TestUnavailable" class="btn btn-primary">Подробнее</a>
                    </div>
                </div>
            </div>
        </div>
    `;

    const modalContainer = document.createElement('div');
    modalContainer.innerHTML = modalHtml;
    document.body.appendChild(modalContainer);

    const modal = new bootstrap.Modal(document.getElementById('unavailableTestModal'));
    modal.show();

    document.getElementById('unavailableTestModal').addEventListener('hidden.bs.modal', function () {
        modalContainer.remove();
    });
}

// Обработчик клика по кнопке "Пройти тест"
function setupTakeTestButtons() {
    console.log('🎯 Настройка кнопок "Пройти тест"');

    document.addEventListener('click', function (e) {
        const takeTestBtn = e.target.closest('.btn-primary[href*="TakeTest"]');
        if (!takeTestBtn) return;

        e.preventDefault();

        const href = takeTestBtn.getAttribute('href');
        const testIdMatch = href.match(/\/Test\/TakeTest\/(\d+)/);
        if (!testIdMatch) return;

        const testId = parseInt(testIdMatch[1]);

        console.log(`🔄 Проверка доступности теста ${testId}`);

        // Проверяем доступность теста
        checkTestAvailability(testId)
            .then(testInfo => {
                if (testInfo.available) {
                    // Переходим на страницу теста в ТОЙ ЖЕ вкладке
                    console.log(`✅ Тест доступен, переход на: ${href}`);
                    window.location.href = href; // Только эта строка открывает ссылку
                } else {
                    // Показываем модальное окно с информацией
                    console.log('❌ Тест недоступен:', testInfo.message);
                    showTestUnavailableModal(testInfo);
                }
            })
            .catch(error => {
                console.error('Ошибка проверки доступности:', error);
                alert('Ошибка проверки доступности теста. Попробуйте еще раз.');
            });
    });
}

// Обновленный метод инициализации
window.testsModule.initializePage = function () {
    console.log('🚀 Инициализация страницы тестов');

    // Инициализируем модальное окно
    this.testModal = new bootstrap.Modal(document.getElementById("testModal"));

    // Назначаем обработчики
    this.setupEventListeners();

    // Настраиваем кнопки "Пройти тест"
    setupTakeTestButtons();

    // Загружаем курсы
    this.loadCourses();

    console.log('✅ Страница тестов инициализирована');
};