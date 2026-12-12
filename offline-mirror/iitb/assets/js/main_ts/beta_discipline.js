var $;
let jsondata_beta = [];
fetch('excel_to_json_beta.json')
    .then((response) => response.json())
    .then((data) => {
    console.log(data);
    jsondata_beta = data;
    filltable_beta();
});
function filltable_beta() {
    if ($.fn.dataTable.isDataTable('#example_beta')) {
        let table = $('#example_beta').DataTable();
        table.destroy();
    }
    let table = (document.getElementById('tbody_beta'));
    table.innerHTML = '';
    for (let i = 0; i < jsondata_beta.length; i++) {
        let row = table.insertRow();
        let cell = row.insertCell();
        cell.innerHTML = `<a href="${jsondata_beta[i].DisciplineURL}">${jsondata_beta[i].DisciplineName}</a>`;
        cell = row.insertCell();
        cell.innerHTML = `<a target="_blank" href="${jsondata_beta[i].LabURL}">${jsondata_beta[i].LabName}</a>`;
        cell = row.insertCell();
        cell.innerHTML = `<a target="_blank" href="${jsondata_beta[i].ExperimentURL}">${jsondata_beta[i].ExperimentName}</a>`;
        cell = row.insertCell();
        cell.innerHTML = `${jsondata_beta[i].PIC}`;
    }
    $(document).ready(function () {
        $('#example_beta').DataTable({
            fixedHeader: true,
            responsive: true,
            paging: true,
            searching: true,
            info: false,
        });
    });
}