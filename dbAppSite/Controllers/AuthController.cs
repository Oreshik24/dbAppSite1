using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using System.Security.Cryptography;
using System.Text;
using TestPO.Data;
using TestPO.Models;

namespace TestPO.Controllers
{
    [Route("Auth")]
    public class AuthController : Controller
    {
        private readonly ApplicationDbContext _context;

        public AuthController(ApplicationDbContext context)
        {
            _context = context;
        }

        // ✅ РЕГИСТРАЦИЯ (с раздельными фамилией и именем)
        [HttpPost("Register")]
        public async Task<IActionResult> Register(
            [FromForm] string lastName,
            [FromForm] string firstName,
            [FromForm] string email,
            [FromForm] string password,
            [FromForm] string role,
            [FromForm] string confirmPassword)
        {
            try
            {
                // Проверка обязательных полей
                if (string.IsNullOrEmpty(lastName) || string.IsNullOrEmpty(firstName) ||
                    string.IsNullOrEmpty(email) || string.IsNullOrEmpty(password) ||
                    string.IsNullOrEmpty(role) || string.IsNullOrEmpty(confirmPassword))
                {
                    return Json(new { success = false, error = "Все поля обязательны для заполнения" });
                }

                // Проверка паролей
                if (password != confirmPassword)
                {
                    return Json(new { success = false, error = "Пароли не совпадают" });
                }

                if (password.Length < 6)
                {
                    return Json(new { success = false, error = "Пароль должен содержать минимум 6 символов" });
                }

                // Проверка уникальности email
                if (await _context.Users.AnyAsync(u => u.Email == email))
                {
                    return Json(new { success = false, error = "Пользователь с таким email уже существует" });
                }

                // Собираем FullName из фамилии и имени
                var fullName = $"{lastName} {firstName}";

                // Хэширование пароля
                var passwordHash = HashPassword(password);

                // Создание пользователя
                var user = new User
                {
                    FullName = fullName,     // Собираем из фамилии и имени
                    Email = email,
                    PasswordHash = passwordHash,
                    Role = role,
                    CreatedAt = DateTime.Now
                };

                _context.Users.Add(user);
                await _context.SaveChangesAsync();

                // Установка сессии
                HttpContext.Session.SetInt32("UserId", user.UserID);
                HttpContext.Session.SetString("UserEmail", user.Email);
                HttpContext.Session.SetString("UserRole", user.Role);
                HttpContext.Session.SetString("UserName", user.FullName);

                return Json(new
                {
                    success = true,
                    message = $"Регистрация успешна! {fullName} ({role})",
                    user = new
                    {
                        id = user.UserID,
                        name = user.FullName,
                        email = user.Email,
                        role = user.Role
                    }
                });
            }
            catch (Exception ex)
            {
                return Json(new
                {
                    success = false,
                    error = $"Ошибка регистрации: {ex.Message}"
                });
            }
        }

        // ✅ АВТОРИЗАЦИЯ
        [HttpPost("Login")]
        public async Task<IActionResult> Login([FromForm] string email, [FromForm] string password)
        {
            try
            {
                if (string.IsNullOrEmpty(email) || string.IsNullOrEmpty(password))
                {
                    return Json(new { success = false, error = "Email и пароль обязательны" });
                }

                var passwordHash = HashPassword(password);
                var user = await _context.Users
                    .FirstOrDefaultAsync(u => u.Email == email && u.PasswordHash == passwordHash);

                if (user == null)
                {
                    return Json(new { success = false, error = "Неверный email или пароль" });
                }

                HttpContext.Session.SetInt32("UserId", user.UserID);
                HttpContext.Session.SetString("UserEmail", user.Email);
                HttpContext.Session.SetString("UserRole", user.Role);
                HttpContext.Session.SetString("UserName", user.FullName);

                return Json(new
                {
                    success = true,
                    message = $"Вход выполнен успешно! Добро пожаловать, {user.FullName}",
                    user = new
                    {
                        id = user.UserID,
                        name = user.FullName,
                        email = user.Email,
                        role = user.Role
                    }
                });
            }
            catch (Exception ex)
            {
                return Json(new { success = false, error = $"Ошибка входа: {ex.Message}" });
            }
        }

        // ✅ ХЭШИРОВАНИЕ ПАРОЛЯ
        private string HashPassword(string password)
        {
            using var sha256 = SHA256.Create();
            var bytes = Encoding.UTF8.GetBytes(password);
            var hash = sha256.ComputeHash(bytes);
            return Convert.ToBase64String(hash);
        }

        // ✅ ВЫХОД
        [HttpPost("Logout")]
        public IActionResult Logout()
        {
            HttpContext.Session.Clear();
            return Json(new { success = true, message = "Выход выполнен" });
        }
    }
}