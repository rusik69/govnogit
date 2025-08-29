<template>
  <div class="dashboard">
    <h2>Dashboard</h2>
    <p>Welcome to Govnogit! This is where your repositories will be displayed.</p>
    <div class="placeholder">
      <p>No repositories yet. Create your first repository to get started.</p>
    </div>
  </div>
</template>

<script>
export default {
  name: 'Dashboard'
}
</script>

<style scoped>
.dashboard {
  max-width: 1200px;
  margin: 0 auto;
}

.placeholder {
  text-align: center;
  padding: 2rem;
  background-color: #f8f9fa;
  border-radius: 8px;
  margin-top: 2rem;
}
</style>
