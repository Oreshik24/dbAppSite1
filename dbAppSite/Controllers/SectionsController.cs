using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using TestPO.Data;
using TestPO.Models;

namespace TestPO.Controllers
{
    public class SectionController : Controller
    {
        private readonly ApplicationDbContext _context;

        public SectionController(ApplicationDbContext context)
        {
            _context = context;
        }

        // ✅ ОСНОВНОЙ МЕТОД ДОБАВЛЕНИЯ РАЗДЕЛА
        [HttpPost]
        [Route("Section/AddSection")]
        public async Task<IActionResult> AddSection([FromBody] SectionRequest request)
        {
            try
            {
                Console.WriteLine($"🔄 AddSection вызван: CourseId={request.CourseId}, Title='{request.Title}'");

                // 1. Получаем данные пользователя ИЗ СЕССИИ
                var userId = HttpContext.Session.GetInt32("UserId");
                var userRole = HttpContext.Session.GetString("UserRole");

                Console.WriteLine($"👤 Пользователь из сессии: ID={userId}, Role={userRole}");

                // 2. Проверяем авторизацию
                if (userId == null || string.IsNullOrEmpty(userRole))
                {
                    return Json(new
                    {
                        success = false,
                        message = "Необходимо авторизоваться"
                    });
                }

                // 3. Базовая валидация
                if (string.IsNullOrWhiteSpace(request.Title))
                    return Json(new { success = false, message = "Название раздела не может быть пустым." });

                // 4. Проверяем существование курса
                var course = await _context.Courses.FindAsync(request.CourseId);
                if (course == null)
                    return Json(new { success = false, message = "Курс не найден." });

                // 5. ПРОВЕРКА ПРАВ: если не админ, проверяем является ли преподавателем курса
                if (userRole != "Admin")
                {
                    var isTeacherOfCourse = await _context.CourseTeachers
                        .AnyAsync(ct => ct.CourseID == request.CourseId && ct.TeacherID == userId);

                    if (!isTeacherOfCourse)
                    {
                        Console.WriteLine($"❌ Нет прав: пользователь {userId} не преподаватель курса {request.CourseId}");
                        return Json(new
                        {
                            success = false,
                            message = "У вас нет прав для добавления разделов в этот курс"
                        });
                    }
                }

                Console.WriteLine($"✅ Права подтверждены для пользователя {userId}");

                // 6. Создаем раздел
                var section = new Section
                {
                    Title = request.Title.Trim(),
                    CourseID = request.CourseId
                };

                // 7. Сохраняем в БД
                _context.Sections.Add(section);
                await _context.SaveChangesAsync();

                Console.WriteLine($"✅ Раздел сохранен! ID={section.SectionID}");

                // 8. Возвращаем ответ
                return Json(new
                {
                    success = true,
                    message = "Раздел успешно добавлен",
                    sectionId = section.SectionID,
                    courseId = section.CourseID,
                    title = section.Title
                });
            }
            catch (DbUpdateException dbEx)
            {
                Console.WriteLine($"❌ Ошибка БД: {dbEx.InnerException?.Message ?? dbEx.Message}");
                return Json(new
                {
                    success = false,
                    message = "Ошибка базы данных",
                    error = dbEx.InnerException?.Message ?? dbEx.Message
                });
            }
            catch (Exception ex)
            {
                Console.WriteLine($"❌ Ошибка: {ex.Message}");
                return Json(new
                {
                    success = false,
                    message = "Ошибка при добавлении раздела",
                    error = ex.Message
                });
            }
        }

        // ✅ СТАРЫЙ МЕТОД (для обратной совместимости)
        [HttpPost]
        [Route("Section/AddSectionOld")]
        public async Task<IActionResult> AddSectionOld(int courseId, string title)
        {
            if (string.IsNullOrWhiteSpace(title))
                return BadRequest("Название раздела не может быть пустым.");

            var course = await _context.Courses.FindAsync(courseId);
            if (course == null)
                return NotFound("Курс не найден.");

            var section = new Section
            {
                Title = title,
                CourseID = courseId
            };

            _context.Sections.Add(section);
            await _context.SaveChangesAsync();

            return RedirectToAction("Details", "Courses", new { id = courseId });
        }

        // ✅ УДАЛЕНИЕ РАЗДЕЛА (обновленная версия)
        [HttpPost]
        [Route("Section/DeleteSection")]
        public async Task<IActionResult> DeleteSection([FromBody] DeleteSectionRequest request)
        {
            try
            {
                // Получаем данные из сессии
                var userId = HttpContext.Session.GetInt32("UserId");
                var userRole = HttpContext.Session.GetString("UserRole");

                if (userId == null || string.IsNullOrEmpty(userRole))
                {
                    return Json(new { success = false, message = "Необходимо авторизоваться" });
                }

                var section = await _context.Sections
                    .Include(s => s.Course)
                    .ThenInclude(c => c.CourseTeachers)
                    .FirstOrDefaultAsync(s => s.SectionID == request.SectionId);

                if (section == null)
                    return Json(new { success = false, message = "Раздел не найден." });

                // Проверка прав
                if (userRole != "Admin")
                {
                    var isTeacherOfCourse = section.Course?.CourseTeachers?
                        .Any(ct => ct.TeacherID == userId) ?? false;

                    if (!isTeacherOfCourse)
                    {
                        return Json(new
                        {
                            success = false,
                            message = "У вас нет прав для удаления этого раздела"
                        });
                    }
                }

                int courseId = section.CourseID;
                _context.Sections.Remove(section);
                await _context.SaveChangesAsync();

                return Json(new
                {
                    success = true,
                    message = "Раздел успешно удален",
                    courseId = courseId
                });
            }
            catch (Exception ex)
            {
                return Json(new
                {
                    success = false,
                    message = $"Ошибка при удалении раздела: {ex.Message}"
                });
            }
        }

        // ✅ Старая версия удаления
        [HttpPost]
        [Route("Section/DeleteSectionOld")]
        public async Task<IActionResult> DeleteSectionOld(int id)
        {
            var section = await _context.Sections.FindAsync(id);
            if (section == null)
                return NotFound("Раздел не найден.");

            int courseId = section.CourseID;
            _context.Sections.Remove(section);
            await _context.SaveChangesAsync();

            return RedirectToAction("Details", "Courses", new { id = courseId });
        }

        // ✅ ПОЛУЧЕНИЕ всех разделов курса
        [HttpGet]
        [Route("Section/GetSectionsByCourse/{courseId}")]
        public async Task<IActionResult> GetSectionsByCourse(int courseId)
        {
            try
            {
                var sections = await _context.Sections
                    .Where(s => s.CourseID == courseId)
                    .Include(s => s.Tests)
                    .OrderBy(s => s.Title)
                    .Select(s => new
                    {
                        id = s.SectionID,
                        title = s.Title,
                        courseId = s.CourseID,
                        testCount = s.Tests.Count,
                        tests = s.Tests.Select(t => new
                        {
                            id = t.TestID,
                            title = t.Title,
                            description = t.Description
                        })
                    })
                    .ToListAsync();

                return Json(new
                {
                    success = true,
                    sections = sections
                });
            }
            catch (Exception ex)
            {
                return Json(new
                {
                    success = false,
                    message = $"Ошибка при получении разделов: {ex.Message}"
                });
            }
        }

        // ✅ ПОЛУЧЕНИЕ информации о конкретном разделе
        [HttpGet]
        [Route("Section/GetSection/{id}")]
        public async Task<IActionResult> GetSection(int id)
        {
            try
            {
                var section = await _context.Sections
                    .Include(s => s.Course)
                    .Include(s => s.Tests)
                    .FirstOrDefaultAsync(s => s.SectionID == id);

                if (section == null)
                    return Json(new { success = false, message = "Раздел не найден." });

                return Json(new
                {
                    success = true,
                    section = new
                    {
                        id = section.SectionID,
                        title = section.Title,
                        courseId = section.CourseID,
                        courseName = section.Course?.Name,
                        testCount = section.Tests.Count
                    }
                });
            }
            catch (Exception ex)
            {
                return Json(new
                {
                    success = false,
                    message = $"Ошибка при получении раздела: {ex.Message}"
                });
            }
        }

        // ✅ ОБНОВЛЕНИЕ РАЗДЕЛА
        [HttpPost]
        [Route("Section/UpdateSection")]
        public async Task<IActionResult> UpdateSection([FromBody] UpdateSectionRequest request)
        {
            try
            {
                // Получаем данные из сессии
                var userId = HttpContext.Session.GetInt32("UserId");
                var userRole = HttpContext.Session.GetString("UserRole");

                if (userId == null || string.IsNullOrEmpty(userRole))
                {
                    return Json(new { success = false, message = "Необходимо авторизоваться" });
                }

                if (string.IsNullOrWhiteSpace(request.Title))
                    return Json(new { success = false, message = "Название раздела не может быть пустым." });

                var section = await _context.Sections
                    .Include(s => s.Course)
                    .ThenInclude(c => c.CourseTeachers)
                    .FirstOrDefaultAsync(s => s.SectionID == request.SectionId);

                if (section == null)
                    return Json(new { success = false, message = "Раздел не найден." });

                // Проверка прав для редактирования
                if (userRole != "Admin")
                {
                    var isTeacherOfCourse = section.Course?.CourseTeachers?
                        .Any(ct => ct.TeacherID == userId) ?? false;

                    if (!isTeacherOfCourse)
                    {
                        return Json(new
                        {
                            success = false,
                            message = "У вас нет прав для редактирования этого раздела"
                        });
                    }
                }

                section.Title = request.Title;
                await _context.SaveChangesAsync();

                return Json(new
                {
                    success = true,
                    message = "Раздел успешно обновлен",
                    sectionId = section.SectionID
                });
            }
            catch (Exception ex)
            {
                return Json(new
                {
                    success = false,
                    message = $"Ошибка при обновлении раздела: {ex.Message}"
                });
            }
        }
    }

    // ✅ Классы для запросов

    public class SectionRequest
    {
        public int CourseId { get; set; }
        public string Title { get; set; }
        // UserId и UserRole больше не нужны - получаем из сессии
    }

    public class DeleteSectionRequest
    {
        public int SectionId { get; set; }
        // UserId и UserRole больше не нужны - получаем из сессии
    }

    public class UpdateSectionRequest
    {
        public int SectionId { get; set; }
        public string Title { get; set; }
        // UserId и UserRole больше не нужны - получаем из сессии
    }
}