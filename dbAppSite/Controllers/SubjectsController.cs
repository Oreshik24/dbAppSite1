using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using TestPO.Data;
using TestPO.Models;

namespace TestPO.Controllers
{
    public class SubjectsController : Controller
    {
        private readonly ApplicationDbContext _context;

        public SubjectsController(ApplicationDbContext context)
        {
            _context = context;
        }

        // ✅ Страница со списком предметов
        public IActionResult Subjects()
        {
            var courses = _context.Courses
                .Include(c => c.CourseTeachers)
                .ThenInclude(ct => ct.Teacher)
                .ToList();

            ViewBag.Role = HttpContext.Session.GetString("UserRole");
            return View(courses);
        }

        // ✅ Загрузка подробностей о предмете для страницы "Предметы"
        public async Task<IActionResult> DetailsPartial(int id)
        {
            try
            {
                Console.WriteLine($"🔄 Загрузка DetailsPartial для курса ID: {id}");

                var course = await _context.Courses
                    .Include(c => c.CourseTeachers)
                        .ThenInclude(ct => ct.Teacher)
                    .Include(c => c.Sections)  // Только разделы (без тестов)
                    .FirstOrDefaultAsync(c => c.CourseID == id);

                if (course == null)
                {
                    Console.WriteLine($"❌ Курс с ID {id} не найден");
                    return Content("<div class='alert alert-warning'>Предмет не найден</div>");
                }

                Console.WriteLine($"✅ Курс найден: {course.Name}, Разделов: {course.Sections?.Count}");

                // Передаем данные сессии в ViewData
                ViewData["UserRole"] = HttpContext.Session.GetString("UserRole");
                ViewData["UserId"] = HttpContext.Session.GetInt32("UserId");
                ViewData["UserName"] = HttpContext.Session.GetString("UserName");

                // ✅ ВАЖНО: Используем частичную вьюшку только с информацией
                return PartialView("_CourseDetailsPartial", course);
            }
            catch (Exception ex)
            {
                Console.WriteLine($"💥 Ошибка в DetailsPartial: {ex.Message}");
                return Content($"<div class='alert alert-danger'>Ошибка: {ex.Message}</div>");
            }
        }

        // ✅ Загрузка тестов предмета для страницы "Тесты"
        public async Task<IActionResult> TestsPartial(int id)
        {
            try
            {
                Console.WriteLine($"🔄 Загрузка TestsPartial для курса ID: {id}");

                var course = await _context.Courses
                    .Include(c => c.CourseTeachers)
                        .ThenInclude(ct => ct.Teacher)
                    .Include(c => c.Sections)
                        .ThenInclude(s => s.Tests)  // Включаем тесты
                    .FirstOrDefaultAsync(c => c.CourseID == id);

                if (course == null)
                {
                    Console.WriteLine($"❌ Курс с ID {id} не найден");
                    return Content("<div class='alert alert-warning'>Предмет не найден</div>");
                }

                Console.WriteLine($"✅ Курс найден: {course.Name}, Тестов: {course.Sections?.Sum(s => s.Tests?.Count ?? 0)}");

                // Передаем данные сессии в ViewData
                ViewData["UserRole"] = HttpContext.Session.GetString("UserRole");
                ViewData["UserId"] = HttpContext.Session.GetInt32("UserId");
                ViewData["UserName"] = HttpContext.Session.GetString("UserName");

                // ✅ Используем частичную вьюшку с тестами
                return PartialView("_CourseTestsPartial", course);
            }
            catch (Exception ex)
            {
                Console.WriteLine($"💥 Ошибка в TestsPartial: {ex.Message}");
                return Content($"<div class='alert alert-danger'>Ошибка: {ex.Message}</div>");
            }
        }

        // ✅ Получение списка преподавателей (для выпадающего списка)
        [HttpGet]
        public IActionResult GetTeachers()
        {
            try
            {
                var teachers = _context.Users
                    .Where(u => u.Role == "Teacher" || u.Role == "Admin")
                    .Select(u => new {
                        userID = u.UserID,
                        fullName = u.FullName
                    })
                    .ToList();

                Console.WriteLine($"✅ Загружено {teachers.Count} преподавателей");
                return Json(teachers);
            }
            catch (Exception ex)
            {
                Console.WriteLine($"❌ Ошибка GetTeachers: {ex.Message}");
                return Json(new List<object>());
            }
        }

        // ✅ Добавление нового предмета
        [HttpPost]
        public async Task<IActionResult> Add([FromForm] string name, [FromForm] string description, [FromForm] List<int> teacherIds)
        {
            try
            {
                Console.WriteLine($"🔄 Добавление предмета: {name}");

                if (string.IsNullOrWhiteSpace(name))
                {
                    Console.WriteLine("❌ Пустое название предмета");
                    return Json(new { success = false, message = "Название не может быть пустым" });
                }

                if (await _context.Courses.AnyAsync(c => c.Name == name))
                {
                    Console.WriteLine($"❌ Предмет {name} уже существует");
                    return Json(new { success = false, message = "Такой предмет уже существует" });
                }

                var newCourse = new Course
                {
                    Name = name,
                    Description = description,
                };

                _context.Courses.Add(newCourse);
                await _context.SaveChangesAsync(); // Присваиваем CourseID

                Console.WriteLine($"✅ Создан курс ID: {newCourse.CourseID}");

                // Привязка преподавателей
                if (teacherIds != null && teacherIds.Count > 0)
                {
                    Console.WriteLine($"🔄 Привязка {teacherIds.Count} преподавателей");

                    foreach (var teacherId in teacherIds)
                    {
                        var teacherExists = await _context.Users.AnyAsync(u => u.UserID == teacherId);
                        if (!teacherExists)
                        {
                            Console.WriteLine($"⚠️ Преподаватель с ID={teacherId} не найден, пропускаем");
                            continue;
                        }

                        var courseTeacher = new CourseTeacher
                        {
                            CourseID = newCourse.CourseID,
                            TeacherID = teacherId
                        };

                        _context.CourseTeachers.Add(courseTeacher);
                    }

                    await _context.SaveChangesAsync();
                    Console.WriteLine("✅ Преподаватели привязаны");
                }

                return Json(new
                {
                    success = true,
                    message = "Предмет успешно добавлен!",
                    courseId = newCourse.CourseID
                });
            }
            catch (Exception ex)
            {
                Console.WriteLine($"💥 Ошибка Add: {ex.Message}");
                return Json(new
                {
                    success = false,
                    message = $"Ошибка: {ex.InnerException?.Message ?? ex.Message}"
                });
            }
        }
    }
}