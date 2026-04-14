namespace dbAppSite.ViewModels
{
    public class TestCreateViewModel
    {
        public string Title { get; set; }
        public string Description { get; set; }

        public int TimeLimit { get; set; }
        public int Attempts { get; set; }

        public int SectionId { get; set; }

        public IFormFile JsonFile { get; set; }
    }
}
