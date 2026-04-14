using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace TestPO.Models
{
    public class Section
    {
        [Key]
        public int SectionID { get; set; }

        [Required]
        [ForeignKey("Course")]
        public int CourseID { get; set; }  // <-- внешний ключ на Course

        [Required]
        public string Title { get; set; }  // <-- просто строка

        public Course Course { get; set; }

        public List<Test> Tests { get; set; } = new();
    }
}
