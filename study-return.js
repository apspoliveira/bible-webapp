(function () {
  'use strict';

  var query = new URLSearchParams(location.search).get('studyReturn');
  if (!query) return;
  var link = document.getElementById('returnToStudy');
  var state = new URLSearchParams(query);
  link.href = 'study-library.html?' + state.toString();
  if (state.get('collection') === 'prophecy') link.textContent = 'Voltar ao Espírito de Profecia';
  link.classList.remove('d-none');
})();
