using './main.bicep'

param foundryResourceGroupName = readEnvironmentVariable('FOUNDRY_RESOURCE_GROUP_NAME')
param foundryAccountName = readEnvironmentVariable('FOUNDRY_ACCOUNT_NAME')
