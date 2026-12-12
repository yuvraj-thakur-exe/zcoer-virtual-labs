var $;
function getParameterByName(name) {
    const urlParams = new URLSearchParams(window.location.search);
    const val = urlParams.get(name);
    if (val) return val.split('_').join(' ');
    const p = window.location.pathname || '';
    if (p.includes('discipline-cse')) return 'Computer Science & Engineering';
    if (p.includes('discipline-ece')) return 'Electronics & Communications';
    if (p.includes('discipline-ee')) return 'Electrical Engineering';
    if (p.includes('discipline-me')) return 'Mechanical Engineering';
    if (p.includes('discipline-chemeng')) return 'Chemical Engineering';
    if (p.includes('discipline-bio')) return 'Biotechnology and Biomedical Engineering';
    if (p.includes('discipline-civil')) return 'Civil Engineering';
    if (p.includes('discipline-phys')) return 'Physical Sciences';
    if (p.includes('discipline-chem')) return 'Chemical Sciences';
    return 'All';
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