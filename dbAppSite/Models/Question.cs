using System.Collections.Generic;
using System.ComponentModel.DataAnnotations;

public class Question
{
    public int QuestionID { get; set; }
    public int TestID { get; set; }
    public string Text { get; set; }
    public string QuestionType { get; set; }
    public int Points { get; set; }

    public List<Answer> Answers { get; set; }
}
