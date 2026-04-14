// subjects.js - Управление страницей предметов

console.log('📚 subjects.js начал загрузку');

// Главный модуль для управления предметами
window.subjectsModule = {
    // Состояние
    currentCourseId: null,
    currentCourseName: "",
    addSubjectModal: null,

    // Инициализация страницы
    initializePage: function () {
        console.log('🚀 Инициализация страницы предметов');

        // 1. Настраиваем клики по предметам
        this.setupSubjectClicks();

        // 2. Настраиваем поиск
        this.setupSearch();

        // 3. Настраиваем модальное окно (если есть права)
        this.setupAddSubjectModal();

        console.log('✅ Страница предметов инициализирована');
    },

    // КЛИКИ ПО ПРЕДМЕТАМ - ОСНОВНАЯ ФУНКЦИЯ
    setupSubjectClicks: function () {
        console.log('🎯 Настраиваем клики по предметам...');

        const allSubjects = document.querySelectorAll('.subject-item');
        console.log(`Найдено предметов: ${allSubjects.length}`);

        if (allSubjects.length === 0) {
            console.log('ℹ️ Нет предметов для обработки');
            return;
        }

        allSubjects.forEach((item, index) => {
            console.log(`Обрабатываем предмет ${index}: "${item.textContent.trim()}"`);

            // Удаляем старые обработчики
            const newItem = item.cloneNode(true);
            item.parentNode.replaceChild(newItem, item);

            // Добавляем НОВЫЙ обработчик
            newItem.addEventListener('click', function (event) {
                console.log('🖱️ КЛИК ПО ПРЕДМЕТУ!');
                console.log('Текст:', this.textContent);
                console.log('Data-id:', this.getAttribute('data-id'));

                // 1. Подсвечиваем активный
                document.querySelectorAll('.subject-item').forEach(i => {
                    i.classList.remove('active');
                });
                this.classList.add('active');

                // 2. Получаем ID предмета
                const courseId = this.getAttribute('data-id');
                if (!courseId) {
                    console.error('❌ Нет data-id!');
                    alert('Ошибка: у предмета нет ID');
                    return;
                }

                // 3. Загружаем информацию о предмете
                subjectsModule.loadSubjectInfo(courseId);
            });

            // Делаем явно кликабельным
            newItem.style.cursor = 'pointer';
            newItem.title = 'Нажмите для просмотра информации о предмете';
        });

        console.log('✅ Обработчики кликов установлены на всех предметах');

        // Автоматически выбираем первый предмет
        if (allSubjects.length > 0 && !this.currentCourseId) {
            console.log('🔄 Автоматически выбираем первый предмет...');
            allSubjects[0].click();
        }
    },

    // ЗАГРУЗКА ИНФОРМАЦИИ О ПРЕДМЕТЕ
    loadSubjectInfo: async function (courseId) {
        console.log(`📥 Загружаю информацию о предмете ID: ${courseId}`);

        this.currentCourseId = courseId;
        const container = document.getElementById('subjectInfoContainer');

        if (!container) {
            console.error('❌ Не найден контейнер для информации!');
            return;
        }

        // Показываем анимацию загрузки
        container.innerHTML = `
            <div class="loading-container">
                <div class="spinner"></div>
                <h4>Загружаем информацию...</h4>
                <p class="text-muted">Пожалуйста, подождите</p>
            </div>
        `;

        try {
            // Делаем запрос к серверу
            const response = await fetch(`/Subjects/DetailsPartial/${courseId}`);
            console.log('Ответ сервера:', response.status, response.statusText);

            if (!response.ok) {
                throw new Error(`Ошибка сервера: ${response.status} ${response.statusText}`);
            }

            const html = await response.text();
            console.log(`Получено ${html.length} символов HTML`);

            // Вставляем в контейнер с анимацией
            container.style.opacity = '0';
            container.innerHTML = html;

            // Плавное появление
            setTimeout(() => {
                container.style.opacity = '1';
                container.style.transition = 'opacity 0.3s ease-in-out';
            }, 50);

            console.log('✅ Информация о предмете загружена!');

        } catch (error) {
            console.error('💥 Ошибка загрузки:', error);
            container.innerHTML = `
                <div class="text-center p-5">
                    <div class="alert alert-danger">
                        <h5>Ошибка загрузки</h5>
                        <p>Не удалось загрузить информацию о предмете.</p>
                        <p><small>${error.message}</small></p>
                        <button onclick="subjectsModule.loadSubjectInfo(${courseId})" class="btn btn-sm btn-primary mt-2">
                            Повторить
                        </button>
                    </div>
                </div>
            `;
        }
    },

    // НАСТРОЙКА ПОИСКА
    setupSearch: function () {
        const searchInput = document.getElementById('searchSubjects');
        if (!searchInput) return;

        searchInput.addEventListener('input', function () {
            const term = this.value.toLowerCase().trim();
            let visibleCount = 0;

            document.querySelectorAll('.subject-item').forEach(item => {
                const text = item.textContent.toLowerCase();
                const isVisible = text.includes(term);

                item.style.display = isVisible ? '' : 'none';

                if (isVisible) visibleCount++;
            });

            // Обновляем статистику
            const totalItems = document.querySelectorAll('.subject-item').length;
            console.log(`🔍 Поиск: "${term}" - найдено ${visibleCount} из ${totalItems}`);
        });
    },

    // НАСТРОЙКА МОДАЛЬНОГО ОКНА ДОБАВЛЕНИЯ ПРЕДМЕТА
    setupAddSubjectModal: function () {
        const openBtn = document.getElementById('openAddSubjectModal');
        const closeBtn = document.getElementById('closeAddSubjectModal');
        const modal = document.getElementById('addSubjectModal');
        const saveBtn = document.getElementById('saveSubjectBtn');

        if (!openBtn || !modal) {
            console.log('ℹ️ Модальное окно добавления предмета не доступно');
            return;
        }

        // Открытие модального окна
        openBtn.addEventListener('click', () => {
            console.log('📋 Открытие модального окна добавления предмета');

            // Очищаем форму
            document.getElementById('subjectNameInput').value = '';
            document.getElementById('subjectDescriptionInput').value = '';

            // Загружаем преподавателей (если админ)
            if (window.userData.userRole === 'Admin') {
                this.loadTeachers();
            }

            modal.style.display = 'block';
        });

        // Закрытие модального окна
        closeBtn.addEventListener('click', () => {
            modal.style.display = 'none';
        });

        // Закрытие по клику вне окна
        window.addEventListener('click', (event) => {
            if (event.target === modal) {
                modal.style.display = 'none';
            }
        });

        // Сохранение предмета
        if (saveBtn) {
            saveBtn.addEventListener('click', () => this.saveSubject());
        }

        // Обработка Enter в модальном окне
        const nameInput = document.getElementById('subjectNameInput');
        if (nameInput) {
            nameInput.addEventListener('keypress', (e) => {
                if (e.key === 'Enter') {
                    e.preventDefault();
                    this.saveSubject();
                }
            });
        }
    },

    // ЗАГРУЗКА ПРЕПОДАВАТЕЛЕЙ
    loadTeachers: async function () {
        try {
            const response = await fetch('/Subjects/GetTeachers');
            const teachers = await response.json();

            const select = document.getElementById('teacherSelect');
            if (select) {
                select.innerHTML = '';
                teachers.forEach(teacher => {
                    const option = document.createElement('option');
                    option.value = teacher.userID;
                    option.textContent = teacher.fullName;
                    select.appendChild(option);
                });

                console.log(`✅ Загружено ${teachers.length} преподавателей`);
            }
        } catch (error) {
            console.error('❌ Ошибка загрузки преподавателей:', error);
        }
    },

    // СОХРАНЕНИЕ ПРЕДМЕТА
    saveSubject: async function () {
        const nameInput = document.getElementById('subjectNameInput');
        const descInput = document.getElementById('subjectDescriptionInput');
        const teacherSelect = document.getElementById('teacherSelect');
        const saveBtn = document.getElementById('saveSubjectBtn');

        const name = nameInput.value.trim();
        const description = descInput.value.trim();

        if (!name) {
            alert('Введите название предмета');
            nameInput.focus();
            return;
        }

        // Собираем данные
        const data = {
            name: name,
            description: description
        };

        // Добавляем преподавателей если есть
        if (window.userData.userRole === 'Admin' && teacherSelect) {
            const selectedTeachers = Array.from(teacherSelect.selectedOptions)
                .map(option => parseInt(option.value));
            data.teacherIds = selectedTeachers;
        } else {
            // Если не админ, добавляем текущего пользователя
            data.teacherIds = [window.userData.userId];
        }

        try {
            // Показываем загрузку
            saveBtn.disabled = true;
            saveBtn.textContent = 'Сохранение...';

            console.log('💾 Сохранение предмета:', data);

            // Отправляем запрос
            const response = await fetch('/Subjects/Add', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify(data)
            });

            const result = await response.json();
            console.log('📦 Ответ сервера:', result);

            if (result.success) {
                console.log('✅ Предмет сохранен! ID:', result.courseId);
                alert('✅ Предмет успешно добавлен!');

                // Закрываем модальное окно
                document.getElementById('addSubjectModal').style.display = 'none';

                // Перезагружаем страницу
                location.reload();
            } else {
                alert('❌ Ошибка: ' + result.message);
            }

        } catch (error) {
            console.error('🚨 Ошибка сети:', error);
            alert('❌ Ошибка сети: ' + error.message);
        } finally {
            // Восстанавливаем кнопку
            if (saveBtn) {
                saveBtn.disabled = false;
                saveBtn.textContent = 'Сохранить предмет';
            }
        }
    },

    // ФУНКЦИЯ ДОБАВЛЕНИЯ РАЗДЕЛА (для использования из других частей)
    addSection: async function (courseId) {
        console.log('📝 addSection вызван для курса:', courseId);

        const title = prompt('Введите название нового раздела:');
        if (!title || title.trim() === '') return;

        try {
            const response = await fetch('/Section/AddSection', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    CourseId: courseId,
                    Title: title.trim()
                })
            });

            const result = await response.json();
            console.log('Ответ сервера:', result);

            if (result.success) {
                alert('✅ ' + result.message);
                // Перезагружаем информацию о предмете
                this.loadSubjectInfo(courseId);
            } else {
                alert('❌ ' + result.message);
                console.error('Ошибка добавления:', result);
            }
        } catch (error) {
            console.error('Ошибка сети:', error);
            alert('❌ Ошибка сети');
        }
    }
};

// Автоматическая инициализация при загрузке страницы
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () {
        // Проверяем, что мы на странице предметов
        if (document.getElementById('subjectList') && document.getElementById('subjectInfoContainer')) {
            window.subjectsModule.initializePage();
        }
    });
} else {
    if (document.getElementById('subjectList') && document.getElementById('subjectInfoContainer')) {
        window.subjectsModule.initializePage();
    }
}

// Функции для отладки
window.debugSubjects = {
    // Перезагрузить обработчики
    reloadHandlers: function () {
        console.log('🔄 Перезагружаем обработчики...');
        subjectsModule.setupSubjectClicks();
        subjectsModule.setupSearch();
    },

    // Протестировать клик по первому предмету
    testFirst: function () {
        const first = document.querySelector('.subject-item');
        if (first) {
            console.log('🧪 Тестируем клик по первому предмету');
            first.click();
        } else {
            console.error('Нет предметов для теста');
        }
    },

    // Проверить все предметы
    checkAll: function () {
        const items = document.querySelectorAll('.subject-item');
        console.log(`Всего предметов: ${items.length}`);
        items.forEach((item, i) => {
            console.log(`Предмет ${i}:`, {
                id: item.getAttribute('data-id'),
                text: item.textContent.trim(),
                isActive: item.classList.contains('active')
            });
        });
    },

    // Тест добавления раздела
    testAddSection: function (courseId = null) {
        const id = courseId || subjectsModule.currentCourseId;
        if (!id) {
            console.error('❌ Нет выбранного курса');
            alert('Сначала выберите предмет');
            return;
        }

        console.log('🧪 Тест добавления раздела для курса:', id);
        subjectsModule.addSection(id);
    }
};

console.log('✅ subjects.js загружен и готов');