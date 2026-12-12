let header_content = `
<div class="container">
<div class="row">
   <div class="col-lg-12">
      <nav class="navbar navbar-expand-lg">
         <a style="background-color: white; padding: 5px; border-radius: 5px;" class="navbar-brand"
            href="index.html">
            <img src="./assets/images/header_img/IITB_OP-logo.png" alt="Logo" />
            <img src="./assets/images/header_img/vlabs-logo2.png" alt="Logo" />

         </a>
         <button class="navbar-toggler">
            <span class="toggler-icon"> </span>
            <span class="toggler-icon"> </span>
            <span class="toggler-icon"> </span>
         </button>

         <div class="navbar-collapse">
            <ul id="nav" class="navbar-nav mx-auto">
               <li class="nav-item">
                  <a class="ud-menu-scroll" href="#home">Intro</a>
               </li>

               <li class="nav-item">
                  <a class="ud-menu-scroll" href="#disciplines">Labs</a>
               </li>
               <li class="nav-item" style="display: none">
                  <a href="beta_labs.html">Beta Labs</a>
               </li>
               <li class="nav-item">
                  <a class="ud-menu-scroll" href="#about">About Us</a>
               </li>
               <li class="nav-item">
                  <a  href="https://vlabsdev.in/" target="_blank">VLabsDev</a>
               </li>
               <li class="nav-item">
                  <a href="https://iitb.vlabs.co.in/outreachportal/" target="_blank">Outreachportal</a>
               </li>
            </ul>
         </div>

         <!-- <div class="navbar-btn d-none d-sm-inline-block">
            <img style="background-color: white; padding: 7px; border-radius: 5px;"
               src="./assets/images/header_img/IITB_OP-logo.png" alt="Logo" />
         </div> -->
      </nav>
   </div>
</div>
</div>
`;
let header = document.querySelector('.header');
header.innerHTML = header_content;