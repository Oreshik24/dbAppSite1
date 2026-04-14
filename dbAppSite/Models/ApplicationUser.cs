using Microsoft.AspNetCore.Identity;

namespace TestPO.Models
{
    public class ApplicationUser : IdentityUser
    {
        public string FullName { get; set; }  // 👈 Дополнительное поле
        public string Role { get; set; }
        public DateTime CreatedAt { get; set; }
    }
}
