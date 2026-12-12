var $;
function getParameterByName(name) {
    const urlParams = new URLSearchParams(window.location.search);
    return urlParams.get(name).split('_').join(' ');
}
const discipline_value = getParameterByName('discipline');
let dis = (document.getElementById('discipline'));
dis.value = discipline_value;
// Assuming you have the data in a JSON file
// Replace 'data.json' with your JSON file path
let jsondata = [];
fetch('excel_to_json.json')
    .then((response) => response.json())
    .then((data) => {
    console.log(data);
    jsondata = data;
    filltable();
});
function filltable() {
    if ($.fn.dataTable.isDataTable('#example')) {
        let table = $('#example').DataTable();
        table.destroy();
    }
    let table = (document.getElementById('tbody'));
    table.innerHTML = '';
    let discipline_div = (document.getElementById('discipline'));
    let discipline = discipline_div.value;
    if (discipline == 'All') {
        for (let i = 0; i < jsondata.length; i++) {
            let row = table.insertRow();
            let cell = row.insertCell();
            cell.innerHTML = `<a href="${jsondata[i].DisciplineURL}">${jsondata[i].DisciplineName}</a>`;
            cell = row.insertCell();
            cell.innerHTML = `<a target="_blank" href="${jsondata[i].LabURL}">${jsondata[i].LabName}</a>`;
            cell = row.insertCell();
            cell.innerHTML = `<a target="_blank" href="${jsondata[i].ExperimentURL}">${jsondata[i].ExperimentName}</a>`;
            cell = row.insertCell();
            cell.innerHTML = `${jsondata[i].PIC}`;
        }
    }
    else {
        for (let i = 0; i < jsondata.length; i++) {
            if (jsondata[i].DisciplineName == discipline) {
                let row = table.insertRow();
                let cell = row.insertCell();
                cell.innerHTML = `<a href="${jsondata[i].DisciplineURL}">${jsondata[i].DisciplineName}</a>`;
                cell = row.insertCell();
                cell.innerHTML = `<a target="_blank" href="${jsondata[i].LabURL}">${jsondata[i].LabName}</a>`;
                cell = row.insertCell();
                cell.innerHTML = `<a target="_blank" href="${jsondata[i].ExperimentURL}">${jsondata[i].ExperimentName}</a>`;
                cell = row.insertCell();
                cell.innerHTML = `${jsondata[i].PIC}`;
            }
        }
    }
    $(document).ready(function () {
        $('#example').DataTable({
            fixedHeader: true,
            responsive: true,
            paging: true,
            searching: true,
            info: false,
        });
    });
}
//# sourceMappingURL=discipline.js.map