from docx import Document
from docx.shared import Inches, Pt, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.section import WD_SECTION
from docx.oxml import OxmlElement
from docx.oxml.ns import qn

OUT = r"C:\Users\samee\Documents\Codex\2026-08-14\ca\outputs\moment-distribution-method-frame\Moment_Distribution_Method_Pretest_Posttest.docx"

pre = [
    ("What is the main purpose of the moment distribution method?", ["To determine member moments by balancing joint moments iteratively", "To calculate only the reactions of determinate structures", "To replace compatibility equations with force polygons", "To find axial forces without considering rotations"], "A"),
    ("In the experiment's sign convention, which rotation or moment is positive?", ["Clockwise", "Anticlockwise", "Upward", "Toward the left support"], "B"),
    ("For a prismatic member with both ends fixed, what is its rotational stiffness at one end?", ["EI/L", "3EI/L", "4EI/L", "12EI/L"], "C"),
    ("For a member carrying a full-span uniformly distributed load w, what is the magnitude of each fixed-end moment?", ["wL/2", "wL²/8", "wL²/10", "wL²/12"], "D"),
    ("How is a member's distribution factor at a joint calculated?", ["Member stiffness divided by the sum of stiffnesses at that joint", "Sum of joint stiffnesses divided by member length", "Fixed-end moment divided by member stiffness", "Carry-over moment divided by total load"], "A"),
    ("For a prismatic member with the far end fixed, what fraction of an applied end moment is carried to the far end?", ["One quarter", "One half", "Three quarters", "All of it"], "B"),
]
post = [
    ("A 4 m beam carries a uniform load of 20 kN/m. What is the magnitude of its fixed-end moment at either end?", ["13.33 kN·m", "20.00 kN·m", "26.67 kN·m", "40.00 kN·m"], "C"),
    ("At joint B, the beam BC has inertia I and length 4 m. Using relative stiffness k = I/L, what is kBC?", ["0.20I", "0.25I", "0.40I", "0.50I"], "B"),
    ("At joint B, column BA has inertia 2I and length 5 m. Using relative stiffness k = I/L, what is kBA?", ["0.25I", "0.40I", "0.50I", "2.50I"], "B"),
    ("Using kBA = 0.40I and kBC = 0.25I, what is the distribution factor for beam BC at joint B?", ["0.3846", "0.4000", "0.6154", "0.6500"], "A"),
    ("A +12 kN·m moment is applied at one end of a member whose far end is fixed. What is the carry-over moment at the far end?", ["−12 kN·m", "+12 kN·m", "+6 kN·m", "+24 kN·m"], "C"),
    ("The frame carries a symmetric 20 kN/m load over the 4 m beam only. What vertical reaction acts at each support?", ["6.07 kN", "20 kN", "33.93 kN", "40 kN"], "D"),
]

explanations = [
    ("Pretest 1", "Moment distribution balances joints iteratively by distributing unbalanced moments according to member stiffness."),
    ("Pretest 2", "The supplied experiment defines anticlockwise moment and rotation as positive."),
    ("Pretest 3", "With the far end fixed, the member-end rotational stiffness is 4EI/L."),
    ("Pretest 4", "For a full-span UDL, the fixed-end moment magnitude is wL²/12."),
    ("Pretest 5", "DF = kmember / Σk at the joint; distribution factors at a joint sum to 1."),
    ("Pretest 6", "For a prismatic member with a fixed far end, the carry-over factor is 1/2."),
    ("Posttest 1", "wL²/12 = 20 × 4² / 12 = 26.67 kN·m. The two ends have opposite signs."),
    ("Posttest 2", "kBC = I/L = I/4 = 0.25I in the relative-stiffness form used in the experiment."),
    ("Posttest 3", "kBA = 2I/5 = 0.40I."),
    ("Posttest 4", "DFBC = 0.25I/(0.40I + 0.25I) = 0.3846."),
    ("Posttest 5", "Carry-over = 0.5 × 12 = +6 kN·m; the far-end sign is the same for this convention."),
    ("Posttest 6", "Total vertical load is 20 × 4 = 80 kN. By symmetry, each support carries 80/2 = 40 kN upward."),
]

doc = Document()
sec = doc.sections[0]
sec.top_margin = Inches(.62); sec.bottom_margin = Inches(.62)
sec.left_margin = Inches(.72); sec.right_margin = Inches(.72)
styles = doc.styles
styles['Normal'].font.name = 'Aptos'; styles['Normal'].font.size = Pt(10)
styles['Normal'].font.color.rgb = RGBColor(37, 55, 58)
styles['Normal'].paragraph_format.space_after = Pt(2)
styles['Normal'].paragraph_format.line_spacing = 1.04
for name, size, color in [('Title', 23, '18353A'), ('Heading 1', 16, '176D68'), ('Heading 2', 11, '18353A')]:
    s=styles[name]; s.font.name='Aptos Display'; s.font.size=Pt(size); s.font.bold=True; s.font.color.rgb=RGBColor.from_string(color)

def shade(cell, fill):
    tcPr=cell._tc.get_or_add_tcPr(); shd=OxmlElement('w:shd'); shd.set(qn('w:fill'),fill); tcPr.append(shd)

def set_cell_margins(cell, top=80, start=100, bottom=80, end=100):
    tc=cell._tc; tcPr=tc.get_or_add_tcPr(); mar=OxmlElement('w:tcMar')
    for side,val in [('top',top),('start',start),('bottom',bottom),('end',end)]:
        node=OxmlElement('w:'+side); node.set(qn('w:w'),str(val)); node.set(qn('w:type'),'dxa'); mar.append(node)
    tcPr.append(mar)

def add_page_title(title, subtitle):
    p=doc.add_paragraph(style='Title'); p.paragraph_format.space_after=Pt(2); p.add_run(title)
    p=doc.add_paragraph(); p.paragraph_format.space_after=Pt(10)
    r=p.add_run(subtitle); r.font.size=Pt(10); r.font.color.rgb=RGBColor(89,108,110)

def add_questions(items, prefix):
    for i,(question, options, correct) in enumerate(items,1):
        p=doc.add_paragraph(); p.paragraph_format.keep_with_next=True; p.paragraph_format.space_before=Pt(4); p.paragraph_format.space_after=Pt(2)
        run=p.add_run(f'{i}.  {question}'); run.bold=True; run.font.size=Pt(10.5)
        for letter, option in zip('ABCD',options):
            p=doc.add_paragraph(); p.paragraph_format.left_indent=Inches(.27); p.paragraph_format.first_line_indent=Inches(-.2); p.paragraph_format.space_after=Pt(0); p.paragraph_format.keep_together=True
            p.add_run(f'{letter}.  {option}')

add_page_title('Moment Distribution Method', 'Pretest and post-test questions · Experiment 9 non-sway frame')
p=doc.add_paragraph(); p.paragraph_format.space_after=Pt(7)
r=p.add_run('Student: ______________________________     Date: ______________     Score: ____ / 6'); r.bold=True; r.font.size=Pt(9.5)
doc.add_heading('Pretest', level=1)
p=doc.add_paragraph('Choose one answer for each question. Complete this section before beginning the simulation.'); p.paragraph_format.space_after=Pt(6)
add_questions(pre,'pre')

doc.add_page_break()
add_page_title('Post-Test', 'Apply the method to the supplied non-sway frame')
p=doc.add_paragraph(); p.paragraph_format.space_after=Pt(7)
r=p.add_run('Student: ______________________________     Date: ______________     Score: ____ / 6'); r.bold=True; r.font.size=Pt(9.5)
p=doc.add_paragraph('Choose one answer for each question. Use w = 20 kN/m, LBC = 4 m, column height = 5 m, and column inertia = 2I.'); p.paragraph_format.space_after=Pt(7)
doc.add_heading('Post-Test', level=1)
add_questions(post,'post')

doc.add_page_break()
add_page_title('Answer Key and Calculations', 'Keep this page separate when using the questions as a student handout.')
for idx,(title, explanation) in enumerate(explanations):
    p=doc.add_paragraph(); p.paragraph_format.keep_together=True; p.paragraph_format.space_after=Pt(6)
    label, num = title.split()
    r=p.add_run(f'{title}: '); r.bold=True; r.font.color.rgb=RGBColor(23,109,104)
    correct=(pre if label=='Pretest' else post)[int(num)-1][2]
    p.add_run(f'Correct answer {correct}. {explanation}')
p=doc.add_paragraph(); p.paragraph_format.space_before=Pt(5)
r=p.add_run('Calculation note. '); r.bold=True
p.add_run('The experiment uses k = I/L as a relative stiffness (the common 4E factor cancels at a joint when all connected member ends have the same restraint condition). Thus at B, DFBA = 0.40/0.65 = 0.6154 and DFBC = 0.25/0.65 = 0.3846. Vertical reactions are distinct from horizontal frame thrust.')

footer=sec.footer.paragraphs[0]; footer.alignment=WD_ALIGN_PARAGRAPH.CENTER
r=footer.add_run('Virtual Labs · Moment Distribution Method · Non-sway frame'); r.font.size=Pt(8); r.font.color.rgb=RGBColor(100,116,117)
doc.save(OUT)
print(OUT)
