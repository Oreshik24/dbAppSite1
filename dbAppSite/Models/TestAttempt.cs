using System;
using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace TestPO.Models
{
    public class TestAttempt
    {
        [Key]
        public int TestAttemptID { get; set; }

        [Required]
        public int TestID { get; set; }

        [Required]
        public int StudentID { get; set; }

        [Required]
        public int AttemptNumber { get; set; }

        public DateTime StartedAt { get; set; } = DateTime.Now;

        public DateTime? CompletedAt { get; set; }

        [Required]
        public int Score { get; set; } = 0;

        [Required]
        public int MaxScore { get; set; } = 0;

        [Required]
        [Range(0, 100)]
        public int Percentage { get; set; } = 0;

        [Required]
        public int TimeSpent { get; set; } = 0; // в секундах

        [Required]
        public bool IsPassed { get; set; } = false;

        // Статус попытки: "NotStarted", "InProgress", "Completed", "Expired"
        [MaxLength(20)]
        public string Status { get; set; } = "NotStarted";

        // Хранение ответов пользователя в JSON формате
        public string UserAnswers { get; set; } = "{}";

        // Хранение полных результатов в JSON формате
        public string Results { get; set; } = "{}";

        // Навигационные свойства
        [ForeignKey("TestID")]
        public virtual Test Test { get; set; }

        [ForeignKey("StudentID")]
        public virtual User Student { get; set; }
    }
}