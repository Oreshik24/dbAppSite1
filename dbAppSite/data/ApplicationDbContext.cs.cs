using Microsoft.EntityFrameworkCore;
using TestPO.Models;

namespace TestPO.Data
{
    public class ApplicationDbContext : DbContext
    {
        public ApplicationDbContext(DbContextOptions<ApplicationDbContext> options)
            : base(options)
        {
        }

        public DbSet<User> Users { get; set; }
        public DbSet<Course> Courses { get; set; }
        public DbSet<CourseTeacher> CourseTeachers { get; set; }
        public DbSet<Section> Sections { get; set; }
        public DbSet<Test> Tests { get; set; }
        public DbSet<TestAttempt> TestAttempts { get; set; }

        protected override void OnModelCreating(ModelBuilder modelBuilder)
        {
            base.OnModelCreating(modelBuilder);

            // СВЯЗЬ КУРС — УЧИТЕЛЯ (многие-ко-многим)
            modelBuilder.Entity<CourseTeacher>()
                .HasKey(ct => new { ct.CourseID, ct.TeacherID });

            modelBuilder.Entity<CourseTeacher>()
                .HasOne(ct => ct.Course)
                .WithMany(c => c.CourseTeachers)
                .HasForeignKey(ct => ct.CourseID);

            modelBuilder.Entity<CourseTeacher>()
                .HasOne(ct => ct.Teacher)
                .WithMany()
                .HasForeignKey(ct => ct.TeacherID);

            // СВЯЗЬ COURSE — SECTION (один-ко-многим)
            modelBuilder.Entity<Section>()
                .HasOne(s => s.Course)
                .WithMany(c => c.Sections)
                .HasForeignKey(s => s.CourseID)
                .OnDelete(DeleteBehavior.Cascade);

            // Хранение JSON файла внутри базы данных
            // nvarchar(max) позволяет хранить большой текст
            modelBuilder.Entity<Test>()
                .Property(t => t.QuestionsJson)
                .HasColumnType("nvarchar(max)");
        }
    }
}
