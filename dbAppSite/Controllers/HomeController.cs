using Microsoft.AspNetCore.Mvc;

namespace YourProjectName.Controllers
{
    public class HomeController : Controller
    {
        // Главная страница
        public IActionResult Index()
        {
            return View();
        }

        // Страница "Предметы"
        public IActionResult Subjects()
        {
            return View();
        }

        public IActionResult Test()
        {
            return View();
        }
    }
}
