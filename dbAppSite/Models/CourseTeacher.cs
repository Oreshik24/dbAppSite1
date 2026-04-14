namespace TestPO.Models
{
    public class CourseTeacher
    {
        public int CourseID { get; set; }
        public Course Course { get; set; }

        public int TeacherID { get; set; }
        public User Teacher { get; set; }
    }
}
