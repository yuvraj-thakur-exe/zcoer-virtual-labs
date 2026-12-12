let footer_content = `
<div class="ud-footer-widgets">
         <div class="container">
            <div class="row">
               <div class="col-xl-4 col-lg-4 col-md-6">
                  <div class="ud-widget">
                     <a href="index.html" class="ud-footer-logo">
                        <img style="background-color: white; padding: 7px; border-radius: 5px;"
                           src="./assets/images/footer_img/IITB_OP-logo.png" alt="logo" />
                     </a>
                     <h5 class="ud-widget-title">Virtual Labs</h5>
                     <p class="ud-widget-desc">
                        INDIAN INSTITUTE OF TECHNOLOGY BOMBAY
                     </p>
                     <p class="ud-widget-desc">
                        MUMBAI 76.
                     </p>
                     <p class="ud-widget-desc">
                        INDIA
                     </p>
                  </div>
               </div>

               <div class="col-xl-3 col-lg-6 col-md-8 col-sm-10">
                  <div class="ud-widget">
                     <ul class="ud-widget-socials">
                        <li>
                           <a href="https://www.facebook.com/VlabsIITB">
                              <i class="fa-brands fa-facebook fa-2x"></i>
                           </a>
                        </li>
                        <li>
                           <a href="https://twitter.com/vlabsiitb">
                              <i class="fa-brands fa-x-twitter fa-2x"></i>
                           </a>
                        </li>
                        <li>
                           <a href="https://www.instagram.com/vlabsiitb/">
                              <i class="fa-brands fa-instagram fa-2x"></i>
                           </a>
                        </li>
                        <li>
                           <a href="https://www.linkedin.com/company/vlabsiitb/">
                              <i class="fa-brands fa-linkedin-in fa-2x"></i>
                           </a>
                        </li>
                     </ul>
                  </div>
               </div>
            </div>
         </div>
      </div>
      <div class="ud-footer-bottom">
         <div class="container">
            <p class="ud-footer-bottom-right">
               © 2023 All Rights Reserved. Powered by Virtual Labs
            </p>
         </div>
      </div>
`;
let footer = (document.querySelector('.ud-footer'));
footer.innerHTML = footer_content;