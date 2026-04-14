using System.Collections.Generic;
using System.ComponentModel.DataAnnotations;

namespace TestPO.Models
{
    public class Course
    {
        [Key]
        public int CourseID { get; set; }

        [Required]
        public string Name { get; set; }

        public string Description { get; set; }

        // ✅ Связь с преподавателями
        public ICollection<CourseTeacher> CourseTeachers { get; set; } = new List<CourseTeacher>();
        public List<Section> Sections { get; set; } = new();
    }
}
