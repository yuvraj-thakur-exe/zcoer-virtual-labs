### Theory

The <strong>Moment Distribution Method</strong> is a structural analysis technique used to determine the internal rotations and moments rotations of joints in statically indeterminate beams and frames by iteratively adjusting the moments among the joints of a structure until all joints are unbalanced. This is done by locking joints that aren't already fixed against rotation, balancing the joint, and then distributing the balancing moment among the members that meet at the joint.

#### Assumptions
We shall restrict our selves to beams and frames made up of prismatic members only. Analysis is restricted to plane frames and beams only.

#### Sign convection 
Anti clockwise moment / rotation +ve
Clockwise moment / rotation -ve

#### 1. Static Indeterminacy
A structure is statically indeterminate if the number of unknown forces (reactions and internal forces) exceeds the number of available equilibrium equations. In such cases, additional equations are needed based on the structure's geometry and deformation characteristics (i.e., compatibility of deformations). Indeterminate beams and frames often arise in practical structures like multi-span bridges and buildings with rigid joints.

#### 2. Member stiffness and the modified stiffness
Member stiffness is the end moment required to produce a unit rotation at the near end while the far-end condition is maintained as specified. For a prismatic member of length L and flexural rigidity EI, the standard rotational stiffness values are:

##### Far end fixed: K = 4EI/L.

##### Far end hinged (zero moment at the far end): K = 3EI/L.

The modified stiffness approach means that the stiffness used in the distribution-factor calculation is adjusted to reflect the rotational restraint represented by the adopted idealisation of the far end. For example, where the experimental procedure idealises a member’s far end as hinged (or as a point of contraflexure), its near-end stiffness is taken as 3EI/L rather than 4EI/L. This is a stiffness modification; it is not an arbitrary reduction factor.

Important: a non-sway frame does not, by itself, make every column a 3EI/L member. If a column’s far end is actually fixed and that restraint is retained in the model, use 4EI/L. Use 3EI/L only for a member whose far-end moment is released or is deliberately idealised as zero in the experiment. The exact member-by-member stiffness assignment must therefore match the rig, support conditions and the experiment’s stated modelling assumption.

If a member has a different far-end restraint, use the stiffness appropriate to that restraint or derive it from the member-end moment-rotation relationship. Where all members have the same E and I, these common factors may cancel in distribution-factor ratios, but the member lengths and end conditions still matter.


<p align="center">
  <img src="images/member_stiffness.png" width="450" alt="Member Stiffness">
</p>

#### 3. Fixed-End Moments (FEM)
When a beam or frame member is subjected to external loads and the ends of the member are restrained (fixed), moments develop at the ends. These are known as fixed-end moments. They are essential in the moment distribution method as they represent the initial unbalanced moments at the joints. For example, for a beam of length L carrying a uniformly distributed load w, the fixed-end moments at the two ends of the beam are given by:

#### FEM<sub>AB</sub> = (wL<sup>2</sup> /12), FEM<sub>BA</sub> = -wL<sup>2</sup>/12

<p align="center">
  <img src="images/FEM-Frame.png" width="450" alt="FEM Frame">
</p>

Where (FEM<sub>AB</sub>) is the moment at end A of member AB, and FEM<sub>BA</sub> is the moment at end B.

#### 4. Distribution Factor (DF)
At each joint, the total moment to be distributed is shared among the connected members based on their relative stiffnesses. This ratio is known as the distribution factor. It ensures that stiffer members carry a larger share of the moment. The distribution factor for a member connected at a joint is calculated as

DF = K <sub>member</sub> / ΣK <sub>all members at the joint</sub>

Where K<sub>member</sub> is the stiffness of the individual member, and the denominator is the sum of stiffnesses of all members connected to the joint.


2.5 Fixed-end moments

Fixed-end moments (FEMs) are the end moments developed when a member is subjected to loading while both ends are prevented from rotating. They form the initial member-end moments before joint balancing. Common cases include:


The algebraic signs depend on the adopted member-end convention. The expressions in the table give magnitudes only. For this experiment, take anticlockwise moment/rotation as positive if that is the convention used in the apparatus sheet, and assign the signs of every FEM consistently from the member-end directions. Do not combine a clockwise-positive FEM table with an anticlockwise-positive distribution table.

### 5. Carry-Over Factor (COF)
When a moment is applied at one end of a member, part of this moment is transferred, or "carried over," to the other end of the member. This is known as the carry-over factor.
The carry-over factor for most beams is 0.5, meaning that if a moment is applied at one end of a member, a moment of 0.5Mwill be carried over to the other end.
