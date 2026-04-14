using System.ComponentModel.DataAnnotations;

namespace TestPO.Models
{
    public class Test
    {
        public int TestID { get; set; }

        [Required]
        public int SectionID { get; set; }
        public Section Section { get; set; }

        [Required]
        [StringLength(100)]
        public string Title { get; set; }

        [StringLength(500)]
        public string Description { get; set; }

        [Range(1, 300)]
        public int TimeLimit { get; set; } 

        [Range(1, 10)]
        public int MaxAttempts { get; set; }

        public string QuestionsJson { get; set; }

        public virtual ICollection<TestAttempt> TestAttempts { get; set; }
    }
}
