using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using TestPO.Data;
using TestPO.Models;
using System.Text.Json;
using System.Text.Json.Serialization;

namespace TestPO.Controllers
{
    public class TestController : Controller
    {
        private readonly ApplicationDbContext _context;

        public TestController(ApplicationDbContext context)
        {
            _context = context;
        }

        // ✅ Главная страница тестов (список тестов)
        public IActionResult Test()
        {
            return View();
        }

        // ✅ Страница просмотра теста (информация о тесте)
        [HttpGet]
        [Route("Test/View/{id}")]
        public async Task<IActionResult> View(int id)
        {
            try
            {
                var userId = HttpContext.Session.GetInt32("UserId");
                var userRole = HttpContext.Session.GetString("UserRole");

                // Базовая проверка авторизации
                if (userId == null || string.IsNullOrEmpty(userRole))
                {
                    TempData["ErrorMessage"] = "Необходимо авторизоваться";
                    return RedirectToAction("Login", "Account");
                }

                // Получаем тест
                var test = await _context.Tests
                    .Include(t => t.Section)
                        .ThenInclude(s => s.Course)
                    .Select(t => new
                    {
                        t.TestID,
                        t.Title,
                        t.Description,
                        t.TimeLimit,
                        t.MaxAttempts,
                        t.QuestionsJson,
                        CourseName = t.Section.Course.Name,
                        SectionTitle = t.Section.Title,
                        CourseID = t.Section.CourseID,
                        SectionID = t.SectionID
                    })
                    .FirstOrDefaultAsync(t => t.TestID == id);

                if (test == null)
                {
                    TempData["ErrorMessage"] = "Тест не найден";
                    return RedirectToAction("Test");
                }

                // Десериализуем вопросы для отображения количества
                List<Question> questions = new List<Question>();
                if (!string.IsNullOrEmpty(test.QuestionsJson))
                {
                    try
                    {
                        var options = new JsonSerializerOptions
                        {
                            PropertyNameCaseInsensitive = true
                        };
                        questions = JsonSerializer.Deserialize<List<Question>>(test.QuestionsJson, options) ?? new List<Question>();
                    }
                    catch
                    {
                        questions = new List<Question>();
                    }
                }

                // Получаем статистику попыток (для студентов)
                var attemptsInfo = new
                {
                    Count = 0,
                    BestScore = 0,
                    BestPercentage = 0,
                    LastAttemptStatus = "NotStarted"
                };

                if (userRole == "Student")
                {
                    // Используем Status для подсчета завершенных попыток
                    var attempts = await _context.TestAttempts
                        .Where(ta => ta.TestID == id && ta.StudentID == userId)
                        .OrderByDescending(ta => ta.AttemptNumber)
                        .ToListAsync();

                    attemptsInfo = new
                    {
                        Count = attempts.Count(ta => ta.Status == "Completed"), // Только завершенные
                        BestScore = attempts.Any() ? attempts.Max(a => a.Score) : 0,
                        BestPercentage = attempts.Any() ? attempts.Max(a => a.Percentage) : 0,
                        LastAttemptStatus = attempts.FirstOrDefault(ta => ta.Status == "InProgress")?.Status ?? "NotStarted"
                    };
                }

                var viewModel = new TestInfoViewModel
                {
                    TestId = test.TestID,
                    Title = test.Title,
                    Description = test.Description,
                    TimeLimit = test.TimeLimit,
                    MaxAttempts = test.MaxAttempts,
                    CourseName = test.CourseName,
                    SectionTitle = test.SectionTitle,
                    CourseID = test.CourseID,
                    SectionID = test.SectionID,
                    QuestionsCount = questions.Count,
                    UserRole = userRole,
                    UserId = userId.Value,
                    AttemptsCount = attemptsInfo.Count,
                    BestScore = attemptsInfo.BestScore,
                    BestPercentage = attemptsInfo.BestPercentage,
                    CanTakeTest = userRole == "Student" && attemptsInfo.Count < test.MaxAttempts,
                    HasInProgressAttempt = attemptsInfo.LastAttemptStatus == "InProgress"
                };

                return View(viewModel);
            }
            catch (Exception ex)
            {
                Console.WriteLine($"❌ Ошибка в View: {ex.Message}");
                TempData["ErrorMessage"] = "Произошла ошибка при загрузке теста";
                return RedirectToAction("Test");
            }
        }

        // ✅ Страница прохождения теста
        [HttpGet]
        [Route("Test/TakeTest/{id}")]
        public async Task<IActionResult> TakeTest(int id)
        {
            try
            {
                var userId = HttpContext.Session.GetInt32("UserId");
                var userRole = HttpContext.Session.GetString("UserRole");

                // Только базовая проверка авторизации
                if (userId == null || string.IsNullOrEmpty(userRole))
                {
                    return RedirectToAction("Login", "Account");
                }

                // Только студенты могут проходить тесты
                if (userRole != "Student")
                {
                    TempData["ErrorMessage"] = "Только студенты могут проходить тесты";
                    return RedirectToAction("Test");
                }

                // Получаем тест
                var testData = await _context.Tests
                    .Include(t => t.Section)
                        .ThenInclude(s => s.Course)
                    .Select(t => new
                    {
                        t.TestID,
                        t.Title,
                        t.Description,
                        t.TimeLimit,
                        t.MaxAttempts,
                        t.QuestionsJson,
                        CourseName = t.Section.Course.Name,
                        SectionTitle = t.Section.Title
                    })
                    .FirstOrDefaultAsync(t => t.TestID == id);

                if (testData == null)
                {
                    TempData["ErrorMessage"] = "Тест не найден";
                    return RedirectToAction("Test");
                }

                // Проверяем количество завершенных попыток по Status
                var completedAttemptsCount = await _context.TestAttempts
                    .CountAsync(ta => ta.TestID == id && ta.StudentID == userId && ta.Status == "Completed");

                if (completedAttemptsCount >= testData.MaxAttempts)
                {
                    TempData["ErrorMessage"] = $"Превышено максимальное количество попыток ({testData.MaxAttempts})";
                    return RedirectToAction("TestUnavailable");
                }

                // Ищем активную попытку по Status
                var activeAttempt = await _context.TestAttempts
                    .FirstOrDefaultAsync(ta => ta.TestID == id &&
                                              ta.StudentID == userId &&
                                              ta.Status == "InProgress");

                int attemptNumber;
                if (activeAttempt != null)
                {
                    // Продолжаем активную попытку
                    attemptNumber = activeAttempt.AttemptNumber;
                }
                else
                {
                    // Создаем новую попытку
                    var existingAttempts = await _context.TestAttempts
                        .Where(ta => ta.TestID == id && ta.StudentID == userId)
                        .OrderByDescending(ta => ta.AttemptNumber)
                        .FirstOrDefaultAsync();

                    attemptNumber = existingAttempts != null ? existingAttempts.AttemptNumber + 1 : 1;

                    // Создаем запись TestAttempt
                    var testAttempt = new TestAttempt
                    {
                        TestID = id,
                        StudentID = userId.Value,
                        AttemptNumber = attemptNumber,
                        StartedAt = DateTime.Now,
                        Status = "InProgress",
                        Score = 0,
                        MaxScore = 0,
                        Percentage = 0,
                        TimeSpent = 0,
                        CompletedAt = null,
                        IsPassed = false,
                        UserAnswers = "{}",
                        Results = "{}"
                    };

                    _context.TestAttempts.Add(testAttempt);
                    await _context.SaveChangesAsync();
                }

                // Десериализуем вопросы
                List<Question> questions = new List<Question>();

                if (!string.IsNullOrEmpty(testData.QuestionsJson))
                {
                    try
                    {
                        Console.WriteLine($"🔄 Десериализация QuestionsJson для теста {id}");

                        // Настройки для десериализации
                        var options = new JsonSerializerOptions
                        {
                            PropertyNameCaseInsensitive = true,
                            AllowTrailingCommas = true,
                            ReadCommentHandling = JsonCommentHandling.Skip
                        };

                        questions = JsonSerializer.Deserialize<List<Question>>(testData.QuestionsJson, options) ?? new List<Question>();
                        Console.WriteLine($"✅ Успешно десериализовано {questions.Count} вопросов");
                    }
                    catch (JsonException ex)
                    {
                        Console.WriteLine($"❌ Ошибка десериализации JSON: {ex.Message}");
                        questions = new List<Question>();
                    }
                    catch (Exception ex)
                    {
                        Console.WriteLine($"❌ Другая ошибка при десериализации: {ex.Message}");
                        questions = new List<Question>();
                    }
                }
                else
                {
                    Console.WriteLine("⚠️ QuestionsJson пустой или null");
                }

                // Создаем ViewModel
                var viewModel = new TakeTestViewModel
                {
                    TestId = testData.TestID,
                    Title = testData.Title,
                    Description = testData.Description,
                    TimeLimit = testData.TimeLimit,
                    MaxAttempts = testData.MaxAttempts,
                    CourseName = testData.CourseName,
                    SectionTitle = testData.SectionTitle,
                    Questions = questions,
                    AttemptNumber = attemptNumber
                };

                ViewBag.AttemptNumber = attemptNumber;
                ViewBag.UserId = userId;
                ViewBag.UserRole = userRole;

                return View("TakeTest", viewModel);
            }
            catch (Exception ex)
            {
                Console.WriteLine($"❌ Ошибка в TakeTest: {ex.Message}");
                Console.WriteLine($"StackTrace: {ex.StackTrace}");
                TempData["ErrorMessage"] = "Произошла ошибка при загрузке теста";
                return RedirectToAction("Test");
            }
        }

        // ✅ Проверка доступности теста
        [HttpGet]
        [Route("Test/CheckTestAvailability/{testId}")]
        public async Task<IActionResult> CheckTestAvailability(int testId)
        {
            try
            {
                Console.WriteLine($"🔍 Проверка доступности теста {testId}");

                var userId = HttpContext.Session.GetInt32("UserId");
                var userRole = HttpContext.Session.GetString("UserRole");

                // Базовая проверка
                if (userId == null || userRole != "Student")
                {
                    Console.WriteLine("❌ Не авторизован или не студент");
                    return Json(new
                    {
                        success = false,
                        message = "Только студенты могут проходить тесты"
                    });
                }

                var test = await _context.Tests.FindAsync(testId);
                if (test == null)
                {
                    Console.WriteLine($"❌ Тест с ID {testId} не найден");
                    return Json(new
                    {
                        success = false,
                        message = "Тест не найден"
                    });
                }

                Console.WriteLine($"✅ Тест найден: {test.Title}, макс. попыток: {test.MaxAttempts}");

                // Используем Status для подсчета завершенных попыток
                var completedAttemptsCount = await _context.TestAttempts
                    .CountAsync(ta => ta.TestID == testId &&
                                     ta.StudentID == userId &&
                                     ta.Status == "Completed");

                var attemptsLeft = test.MaxAttempts - completedAttemptsCount;
                var canTakeTest = attemptsLeft > 0;

                // Получаем лучший результат среди завершенных попыток
                var bestPercentage = await _context.TestAttempts
                    .Where(ta => ta.TestID == testId &&
                                ta.StudentID == userId &&
                                ta.Status == "Completed")
                    .MaxAsync(ta => (int?)ta.Percentage) ?? 0;

                Console.WriteLine($"📊 Статистика: использовано {completedAttemptsCount} из {test.MaxAttempts}, осталось {attemptsLeft}, лучший результат: {bestPercentage}%");

                return Json(new
                {
                    success = true,
                    canTakeTest = canTakeTest,
                    attemptsLeft = attemptsLeft,
                    maxAttempts = test.MaxAttempts,
                    timeLimit = test.TimeLimit,
                    attemptsCount = completedAttemptsCount,
                    testTitle = test.Title,
                    bestPercentage = bestPercentage
                });
            }
            catch (Exception ex)
            {
                Console.WriteLine($"❌ Ошибка CheckTestAvailability: {ex.Message}");
                return Json(new
                {
                    success = false,
                    message = $"Ошибка при проверке доступности: {ex.Message}"
                });
            }
        }

        // ✅ Отправка результатов теста (ИСПРАВЛЕННАЯ ВЕРСИЯ)
        [HttpPost]
        [Route("Test/SubmitTest")]
        public async Task<IActionResult> SubmitTest([FromBody] SubmitTestRequest request)
        {
            try
            {
                Console.WriteLine($"🔄 SubmitTest вызван. TestId: {request.TestId}, UserId: {request.UserId}");
                Console.WriteLine($"📊 Время потрачено: {request.TimeSpent} сек");
                Console.WriteLine($"📝 Количество ответов: {request.Answers?.Count ?? 0}");

                // ДЕТАЛЬНОЕ ЛОГИРОВАНИЕ ВХОДЯЩИХ ДАННЫХ
                if (request.Answers != null && request.Answers.Any())
                {
                    Console.WriteLine("📋 Полученные ответы пользователя:");
                    foreach (var kvp in request.Answers)
                    {
                        Console.WriteLine($"   Ключ: '{kvp.Key}'");
                        Console.WriteLine($"   Значение: [{string.Join(", ", kvp.Value)}]");
                    }
                }
                else
                {
                    Console.WriteLine("⚠️ Ответы пользователя пусты или null");
                }

                var userId = HttpContext.Session.GetInt32("UserId");
                var userRole = HttpContext.Session.GetString("UserRole");

                if (userId == null || userRole != "Student")
                {
                    return Json(new
                    {
                        success = false,
                        message = "Только студенты могут отправлять тесты"
                    });
                }

                // Находим активную попытку
                var testAttempt = await _context.TestAttempts
                    .FirstOrDefaultAsync(ta => ta.TestID == request.TestId &&
                                              ta.StudentID == request.UserId &&
                                              ta.AttemptNumber == request.AttemptNumber &&
                                              ta.Status == "InProgress");

                if (testAttempt == null)
                {
                    Console.WriteLine($"❌ Активная попытка не найдена: TestId={request.TestId}, UserId={request.UserId}, Attempt={request.AttemptNumber}");
                    return Json(new
                    {
                        success = false,
                        message = "Активная попытка не найдена"
                    });
                }

                // Получаем тест
                var test = await _context.Tests
                    .Include(t => t.Section)
                    .FirstOrDefaultAsync(t => t.TestID == request.TestId);

                if (test == null)
                {
                    Console.WriteLine($"❌ Тест не найден: ID={request.TestId}");
                    return Json(new
                    {
                        success = false,
                        message = "Тест не найден"
                    });
                }

                // Десериализуем вопросы
                Console.WriteLine("🔍 Начинаем десериализацию вопросов...");
                List<Question> questions = new List<Question>();

                if (!string.IsNullOrEmpty(test.QuestionsJson))
                {
                    try
                    {
                        var options = new JsonSerializerOptions
                        {
                            PropertyNameCaseInsensitive = true,
                            PropertyNamingPolicy = JsonNamingPolicy.CamelCase
                        };

                        questions = JsonSerializer.Deserialize<List<Question>>(test.QuestionsJson, options) ?? new List<Question>();
                        Console.WriteLine($"✅ Десериализовано {questions.Count} вопросов");

                        // Логируем вопросы для отладки
                        Console.WriteLine("📋 ВОПРОСЫ ИЗ БАЗЫ ДАННЫХ:");
                        for (int i = 0; i < questions.Count; i++)
                        {
                            var question = questions[i];
                            Console.WriteLine($"   [{i}] '{question.Text}'");
                        }
                    }
                    catch (Exception ex)
                    {
                        Console.WriteLine($"❌ Ошибка десериализации: {ex.Message}");
                        questions = new List<Question>();
                    }
                }
                else
                {
                    Console.WriteLine("⚠️ QuestionsJson пустой или null");
                }

                // Рассчитываем результаты
                Console.WriteLine("🔍 Начинаем проверку ответов...");
                int totalScore = 0;
                int maxScore = 0;
                int correctAnswersCount = 0;
                var questionResults = new List<QuestionResultModel>();

                for (int i = 0; i < questions.Count; i++)
                {
                    var question = questions[i];
                    maxScore += question.Points;

                    // Ищем ответ пользователя для этого вопроса
                    List<int> userAnswerIndices = new List<int>();

                    // Способ 1: Ищем по точному совпадению текста вопроса
                    if (request.Answers != null)
                    {
                        // Проверяем все ключи в request.Answers
                        foreach (var kvp in request.Answers)
                        {
                            if (string.Equals(kvp.Key?.Trim(), question.Text?.Trim(), StringComparison.OrdinalIgnoreCase))
                            {
                                userAnswerIndices = kvp.Value;
                                Console.WriteLine($"✅ Нашли ответ для вопроса '{question.Text}': [{string.Join(", ", userAnswerIndices)}]");
                                break;
                            }
                        }
                    }

                    if (userAnswerIndices.Count == 0 && request.Answers != null)
                    {
                        // Если не нашли по тексту, пробуем найти по индексу (для обратной совместимости)
                        string indexKey = i.ToString();
                        if (request.Answers.ContainsKey(indexKey))
                        {
                            userAnswerIndices = request.Answers[indexKey];
                            Console.WriteLine($"✅ Нашли ответ по индексу {i}: [{string.Join(", ", userAnswerIndices)}]");
                        }
                        else
                        {
                            Console.WriteLine($"⚠️ Ответ не найден для вопроса [{i}]: '{question.Text}'");
                            Console.WriteLine($"   Доступные ключи: {string.Join(", ", request.Answers.Keys)}");
                        }
                    }

                    bool isCorrect = false;
                    int pointsEarned = 0;

                    if (question.QuestionType == "single")
                    {
                        // Один правильный ответ
                        var correctAnswerIndex = question.Answers.FindIndex(a => a.IsCorrect);
                        isCorrect = userAnswerIndices.Count == 1 && userAnswerIndices[0] == correctAnswerIndex;
                        pointsEarned = isCorrect ? question.Points : 0;

                        if (isCorrect) correctAnswersCount++;

                        Console.WriteLine($"   Тип: single, Правильный индекс: {correctAnswerIndex}, Ответ пользователя: {(userAnswerIndices.Count > 0 ? userAnswerIndices[0].ToString() : "нет")}, Результат: {isCorrect}");
                    }
                    else if (question.QuestionType == "multiple")
                    {
                        // Несколько правильных ответов
                        var correctAnswerIndices = question.Answers
                            .Select((a, idx) => new { a.IsCorrect, idx })
                            .Where(x => x.IsCorrect)
                            .Select(x => x.idx)
                            .ToList();

                        isCorrect = correctAnswerIndices.Count == userAnswerIndices.Count &&
                                   correctAnswerIndices.All(ca => userAnswerIndices.Contains(ca)) &&
                                   userAnswerIndices.All(ua => correctAnswerIndices.Contains(ua));
                        pointsEarned = isCorrect ? question.Points : 0;

                        if (isCorrect) correctAnswersCount++;

                        Console.WriteLine($"   Тип: multiple, Правильные индексы: [{string.Join(", ", correctAnswerIndices)}], Ответ пользователя: [{string.Join(", ", userAnswerIndices)}], Результат: {isCorrect}");
                    }

                    if (isCorrect)
                    {
                        totalScore += pointsEarned;
                    }

                    // Подготавливаем результаты для отображения
                    var userAnswerTexts = userAnswerIndices
                        .Where(idx => idx >= 0 && idx < question.Answers.Count)
                        .Select(idx => question.Answers[idx].Text)
                        .ToList();

                    var correctAnswerTexts = question.Answers
                        .Where(a => a.IsCorrect)
                        .Select(a => a.Text)
                        .ToList();

                    questionResults.Add(new QuestionResultModel
                    {
                        QuestionText = question.Text,
                        UserAnswer = userAnswerTexts,
                        CorrectAnswer = correctAnswerTexts,
                        IsCorrect = isCorrect,
                        Points = question.Points,
                        PointsEarned = pointsEarned,
                        QuestionType = question.QuestionType
                    });
                }

                int percentage = maxScore > 0 ? (int)Math.Round((double)totalScore / maxScore * 100) : 0;
                bool isPassed = percentage >= 60;

                Console.WriteLine($"\n📊 ИТОГОВЫЕ РЕЗУЛЬТАТЫ:");
                Console.WriteLine($"   Набрано баллов: {totalScore} из {maxScore}");
                Console.WriteLine($"   Процент выполнения: {percentage}%");
                Console.WriteLine($"   Пройден: {isPassed} (порог: 60%)");
                Console.WriteLine($"   Правильных ответов: {correctAnswersCount} из {questions.Count}");

                // Обновляем попытку
                testAttempt.Score = totalScore;
                testAttempt.MaxScore = maxScore;
                testAttempt.Percentage = percentage;
                testAttempt.TimeSpent = request.TimeSpent;
                testAttempt.CompletedAt = DateTime.Now;
                testAttempt.Status = "Completed";
                testAttempt.IsPassed = isPassed;
                testAttempt.UserAnswers = JsonSerializer.Serialize(request.Answers);

                // Сохраняем детальные результаты
                var detailedResults = new TestResultsModel
                {
                    Score = totalScore,
                    MaxScore = maxScore,
                    Percentage = percentage,
                    TotalPoints = totalScore,
                    MaxPoints = maxScore,
                    CorrectAnswers = correctAnswersCount,
                    TotalQuestions = questions.Count,
                    IsPassed = isPassed,
                    TimeSpent = request.TimeSpent,
                    QuestionResults = questionResults
                };

                testAttempt.Results = JsonSerializer.Serialize(detailedResults, new JsonSerializerOptions
                {
                    PropertyNamingPolicy = JsonNamingPolicy.CamelCase,
                    WriteIndented = false
                });

                await _context.SaveChangesAsync();
                Console.WriteLine($"✅ Результаты сохранены. Attempt ID: {testAttempt.TestAttemptID}");

                return Json(new
                {
                    success = true,
                    message = "Тест успешно отправлен",
                    testId = request.TestId,
                    attemptNumber = request.AttemptNumber,
                    score = totalScore,
                    maxScore = maxScore,
                    percentage = percentage,
                    isPassed = isPassed,
                    correctAnswers = correctAnswersCount,
                    totalQuestions = questions.Count
                });
            }
            catch (Exception ex)
            {
                Console.WriteLine($"❌ Критическая ошибка SubmitTest: {ex.Message}");
                Console.WriteLine($"StackTrace: {ex.StackTrace}");
                return Json(new
                {
                    success = false,
                    message = $"Внутренняя ошибка сервера: {ex.Message}"
                });
            }
        }

        // ✅ Страница результатов теста
        [HttpGet]
        [Route("Test/Results/{testId}")]
        public async Task<IActionResult> Results(int testId, int attempt)
        {
            try
            {
                Console.WriteLine($"🔄 Results вызван. TestId: {testId}, Attempt: {attempt}");

                var userId = HttpContext.Session.GetInt32("UserId");
                var userRole = HttpContext.Session.GetString("UserRole");

                if (userId == null)
                {
                    return RedirectToAction("Login", "Account");
                }

                var testAttempt = await _context.TestAttempts
                    .Include(ta => ta.Test)
                    .ThenInclude(t => t.Section)
                    .ThenInclude(s => s.Course)
                    .FirstOrDefaultAsync(ta => ta.TestID == testId &&
                                              ta.StudentID == userId &&
                                              ta.AttemptNumber == attempt &&
                                              ta.Status == "Completed");

                if (testAttempt == null)
                {
                    Console.WriteLine($"❌ Результаты не найдены: TestId={testId}, UserId={userId}, Attempt={attempt}");
                    TempData["ErrorMessage"] = "Результаты не найдены";
                    return RedirectToAction("Test");
                }

                // Десериализуем результаты
                TestResultsModel results;
                try
                {
                    var options = new JsonSerializerOptions
                    {
                        PropertyNameCaseInsensitive = true,
                        PropertyNamingPolicy = JsonNamingPolicy.CamelCase
                    };
                    results = JsonSerializer.Deserialize<TestResultsModel>(testAttempt.Results ?? "{}", options) ?? new TestResultsModel();

                    // Заполняем недостающие данные из testAttempt
                    results.Score = testAttempt.Score;
                    results.MaxScore = testAttempt.MaxScore;
                    results.Percentage = testAttempt.Percentage;
                    results.IsPassed = testAttempt.IsPassed;
                    results.TimeSpent = testAttempt.TimeSpent;

                    // Заполняем TotalPoints и MaxPoints если они 0
                    if (results.TotalPoints == 0) results.TotalPoints = testAttempt.Score;
                    if (results.MaxPoints == 0) results.MaxPoints = testAttempt.MaxScore;
                }
                catch (Exception ex)
                {
                    Console.WriteLine($"❌ Ошибка десериализации результатов: {ex.Message}");
                    results = new TestResultsModel
                    {
                        Score = testAttempt.Score,
                        MaxScore = testAttempt.MaxScore,
                        Percentage = testAttempt.Percentage,
                        TotalPoints = testAttempt.Score,
                        MaxPoints = testAttempt.MaxScore,
                        CorrectAnswers = 0,
                        TotalQuestions = 0,
                        IsPassed = testAttempt.IsPassed,
                        TimeSpent = testAttempt.TimeSpent,
                        QuestionResults = new List<QuestionResultModel>()
                    };
                }

                // Считаем оставшиеся попытки
                var completedAttemptsCount = await _context.TestAttempts
                    .CountAsync(ta => ta.TestID == testId &&
                                     ta.StudentID == userId &&
                                     ta.Status == "Completed");

                var attemptsLeft = testAttempt.Test.MaxAttempts - completedAttemptsCount;
                var nextAttemptAvailable = attemptsLeft > 0 && !testAttempt.IsPassed;

                var viewModel = new TestResultsViewModel
                {
                    TestAttempt = testAttempt,
                    Results = results,
                    Test = testAttempt.Test,
                    AttemptsLeft = attemptsLeft,
                    MaxAttempts = testAttempt.Test.MaxAttempts,
                    NextAttemptAvailable = nextAttemptAvailable,
                    CourseName = testAttempt.Test.Section.Course.Name,
                    SectionTitle = testAttempt.Test.Section.Title
                };

                Console.WriteLine($"✅ Результаты загружены. Score: {results.Score}/{results.MaxScore}, IsPassed: {results.IsPassed}");
                return View("Results", viewModel);
            }
            catch (Exception ex)
            {
                Console.WriteLine($"❌ Ошибка Results: {ex.Message}");
                Console.WriteLine($"StackTrace: {ex.StackTrace}");
                TempData["ErrorMessage"] = "Ошибка загрузки результатов";
                return RedirectToAction("Test");
            }
        }

        [HttpPost]
        [Route("Test/AddTest")]
        public async Task<IActionResult> AddTest([FromBody] AddTestRequest request)
        {
            try
            {
                var userId = HttpContext.Session.GetInt32("UserId");
                var userRole = HttpContext.Session.GetString("UserRole");

                if (userId == null || string.IsNullOrEmpty(userRole))
                {
                    return Json(new
                    {
                        success = false,
                        message = "Необходимо авторизоваться"
                    });
                }

                // Только админы и преподаватели могут создавать тесты
                if (userRole != "Admin" && userRole != "Teacher")
                {
                    return Json(new
                    {
                        success = false,
                        message = "Недостаточно прав"
                    });
                }

                var section = await _context.Sections.FindAsync(request.SectionID);
                if (section == null)
                {
                    return Json(new
                    {
                        success = false,
                        message = "Раздел не найден"
                    });
                }

                var test = new Test
                {
                    SectionID = request.SectionID,
                    Title = request.Title.Trim(),
                    Description = request.Description?.Trim() ?? "",
                    TimeLimit = request.TimeLimit,
                    MaxAttempts = request.MaxAttempts,
                    QuestionsJson = string.IsNullOrEmpty(request.QuestionsJson) ? "[]" : request.QuestionsJson
                };

                _context.Tests.Add(test);
                await _context.SaveChangesAsync();

                return Json(new
                {
                    success = true,
                    message = "Тест успешно создан",
                    testId = test.TestID,
                    sectionId = test.SectionID
                });
            }
            catch (Exception ex)
            {
                Console.WriteLine($"❌ Ошибка: {ex.Message}");
                return Json(new
                {
                    success = false,
                    message = $"Ошибка при создании теста: {ex.Message}"
                });
            }
        }

        // ✅ Получение всех курсов для левого меню
        [HttpGet]
        [Route("Test/GetCourses")]
        public async Task<IActionResult> GetCourses()
        {
            try
            {
                var courses = await _context.Courses
                    .Select(c => new
                    {
                        courseID = c.CourseID,
                        name = c.Name
                    })
                    .ToListAsync();

                return Json(courses);
            }
            catch (Exception ex)
            {
                return Json(new List<object>());
            }
        }

        // ✅ Получение разделов курса
        [HttpGet]
        [Route("Test/GetSections")]
        public async Task<IActionResult> GetSections(int courseId)
        {
            try
            {
                var sections = await _context.Sections
                    .Where(s => s.CourseID == courseId)
                    .Select(s => new
                    {
                        sectionID = s.SectionID,
                        title = s.Title,
                        testCount = s.Tests.Count
                    })
                    .ToListAsync();

                // Создаем HTML для отображения
                var html = "";
                if (sections.Any())
                {
                    html = "<div class='sections-container'>";
                    foreach (var section in sections)
                    {
                        html += $@"
                            <button class='section-item' data-id='{section.sectionID}'>
                                {section.title} ({section.testCount} тестов)
                            </button>
                        ";
                    }
                    html += "</div>";
                }
                else
                {
                    html = "<p>Разделов пока нет</p>";
                }

                return Content(html, "text/html");
            }
            catch (Exception ex)
            {
                return Content("<p>Ошибка загрузки разделов</p>", "text/html");
            }
        }

        [HttpGet]
        [Route("Test/GetTests")]
        public async Task<IActionResult> GetTests(int sectionId)
        {
            try
            {
                var userId = HttpContext.Session.GetInt32("UserId");
                var userRole = HttpContext.Session.GetString("UserRole");

                // Получаем тесты
                var tests = await _context.Tests
                    .Where(t => t.SectionID == sectionId)
                    .Select(t => new
                    {
                        testID = t.TestID,
                        title = t.Title,
                        description = t.Description,
                        timeLimit = t.TimeLimit,
                        maxAttempts = t.MaxAttempts,
                        questionsJson = t.QuestionsJson
                    })
                    .ToListAsync();

                // Создаем HTML
                var html = "";
                if (tests.Any())
                {
                    html = "<div class='tests-list'>";
                    foreach (var test in tests)
                    {
                        // РАЗНЫЕ ССЫЛКИ В ЗАВИСИМОСТИ ОТ РОЛИ
                        string testUrl;
                        string buttonText;

                        if (userRole == "Student")
                        {
                            // Для студентов - сразу на прохождение теста
                            testUrl = Url.Action("TakeTest", "Test", new { id = test.testID });
                            buttonText = "Пройти тест";
                        }
                        else
                        {
                            // Для преподавателей и админов - на просмотр информации
                            testUrl = Url.Action("View", "Test", new { id = test.testID });
                            buttonText = "Просмотр";
                        }

                        // Подсчитываем количество вопросов
                        int questionsCount = 0;
                        if (!string.IsNullOrEmpty(test.questionsJson))
                        {
                            try
                            {
                                var options = new JsonSerializerOptions { PropertyNameCaseInsensitive = true };
                                var questions = JsonSerializer.Deserialize<List<Question>>(test.questionsJson, options);
                                questionsCount = questions?.Count ?? 0;
                            }
                            catch
                            {
                                questionsCount = 0;
                            }
                        }

                        html += $@"
                <div class='test-item' data-id='{test.testID}'>
                    <div class='d-flex justify-content-between align-items-center'>
                        <div class='test-info'>
                            <h5 class='mb-1'>{test.title}</h5>
                            <p class='mb-1 text-muted'>{test.description}</p>
                            <div class='test-meta'>
                                <small class='me-3'><i class='fas fa-clock'></i> {test.timeLimit} мин</small>
                                <small class='me-3'><i class='fas fa-redo'></i> {test.maxAttempts} попыток</small>
                                <small class='me-3'><i class='fas fa-question-circle'></i> {questionsCount} вопросов</small>
                            </div>
                        </div>
                        <div class='test-actions'>
                            <a href='{testUrl}' class='btn btn-primary'>
                                <i class='fas fa-play'></i> {buttonText}
                            </a>
                        </div>
                    </div>
                </div>
                <hr/>
                ";
                    }
                    html += "</div>";
                }
                else
                {
                    html = "<div class='alert alert-info'>Тестов пока нет</div>";
                }

                // Для преподавателей и админов добавляем кнопку создания теста
                if (userRole == "Admin" || userRole == "Teacher")
                {
                    html += $@"
            <div class='text-center mt-4'>
                <button id='createTestBtn' class='btn btn-success btn-lg'>
                    <i class='fas fa-plus'></i> Добавить тест
                </button>
            </div>
            ";
                }

                return Content(html, "text/html");
            }
            catch (Exception ex)
            {
                return Content("<div class='alert alert-danger'>Ошибка загрузки тестов</div>", "text/html");
            }
        }

        // ✅ Страница недоступности теста
        [HttpGet]
        [Route("Test/TestUnavailable")]
        public IActionResult TestUnavailable()
        {
            return View();
        }

        // Классы запросов
        public class AddTestRequest
        {
            public int SectionID { get; set; }
            public string Title { get; set; } = "";
            public string Description { get; set; } = "";
            public int TimeLimit { get; set; }
            public int MaxAttempts { get; set; }
            public string QuestionsJson { get; set; } = "";
        }

        public class UpdateTestRequest
        {
            public int TestId { get; set; }
            public string Title { get; set; } = "";
            public string Description { get; set; } = "";
            public int TimeLimit { get; set; }
            public int MaxAttempts { get; set; }
            public string QuestionsJson { get; set; } = "";
        }

        public class DeleteTestRequest
        {
            public int TestId { get; set; }
        }

        public class TestResultsRequest
        {
            public int TestId { get; set; }
            public int Score { get; set; }
            public int MaxScore { get; set; }
            public int Percentage { get; set; }
            public int TimeSpent { get; set; }
            public Dictionary<string, object> UserAnswers { get; set; } = new Dictionary<string, object>();
            public object Results { get; set; } = new();
        }

        public class StartTestRequest
        {
            public int TestId { get; set; }
        }

        // Модели для View
        public class TestInfoViewModel
        {
            public int TestId { get; set; }
            public string Title { get; set; } = "";
            public string Description { get; set; } = "";
            public int TimeLimit { get; set; }
            public int MaxAttempts { get; set; }
            public string CourseName { get; set; } = "";
            public string SectionTitle { get; set; } = "";
            public int CourseID { get; set; }
            public int SectionID { get; set; }
            public int QuestionsCount { get; set; }
            public string UserRole { get; set; } = "";
            public int UserId { get; set; }
            public int AttemptsCount { get; set; }
            public int BestScore { get; set; }
            public int BestPercentage { get; set; }
            public bool CanTakeTest { get; set; }
            public bool HasInProgressAttempt { get; set; }
        }

        public class TakeTestViewModel
        {
            public int TestId { get; set; }
            public string Title { get; set; } = "";
            public string Description { get; set; } = "";
            public int TimeLimit { get; set; }
            public int MaxAttempts { get; set; }
            public string CourseName { get; set; } = "";
            public string SectionTitle { get; set; } = "";
            public List<Question> Questions { get; set; } = new List<Question>();
            public int AttemptNumber { get; set; }
        }

        public class Question
        {
            [JsonPropertyName("text")]
            public string Text { get; set; } = "";

            [JsonPropertyName("questionType")]
            public string QuestionType { get; set; } = "";

            [JsonPropertyName("points")]
            public int Points { get; set; }

            [JsonPropertyName("answers")]
            public List<Answer> Answers { get; set; } = new List<Answer>();
        }

        public class Answer
        {
            [JsonPropertyName("text")]
            public string Text { get; set; } = "";

            [JsonPropertyName("isCorrect")]
            public bool IsCorrect { get; set; }
        }

        public class SubmitTestRequest
        {
            public int TestId { get; set; }
            public int UserId { get; set; }
            public int AttemptNumber { get; set; }
            public int TimeSpent { get; set; }
            public Dictionary<string, List<int>> Answers { get; set; } = new Dictionary<string, List<int>>();
        }

        // Классы для десериализации результатов теста
        public class TestResultsModel
        {
            public int TotalPoints { get; set; }
            public int MaxPoints { get; set; }
            public int Percentage { get; set; }
            public int CorrectAnswers { get; set; }
            public int TotalQuestions { get; set; }
            public List<QuestionResultModel> QuestionResults { get; set; } = new List<QuestionResultModel>();

            // ДОБАВЛЕННЫЕ СВОЙСТВА
            public bool IsPassed { get; set; }
            public int Score { get; set; }
            public int MaxScore { get; set; }
            public int TimeSpent { get; set; }
            public bool NextAttemptAvailable { get; set; }
            public int AttemptsLeft { get; set; }
            public int MaxAttempts { get; set; }
        }

        public class QuestionResultModel
        {
            public string QuestionText { get; set; } = "";
            public List<string> UserAnswer { get; set; } = new List<string>();
            public List<string> CorrectAnswer { get; set; } = new List<string>();
            public bool IsCorrect { get; set; }
            public int Points { get; set; }
            public int PointsEarned { get; set; }
            public string QuestionType { get; set; } = "";
        }

        public class TestResultsViewModel
        {
            public TestAttempt TestAttempt { get; set; } = new TestAttempt();
            public TestResultsModel Results { get; set; } = new TestResultsModel();
            public Test Test { get; set; } = new Test();
            public int AttemptsLeft { get; set; }
            public int MaxAttempts { get; set; }
            public bool NextAttemptAvailable { get; set; }
            public string CourseName { get; set; } = "";
            public string SectionTitle { get; set; } = "";
        }
    }
}